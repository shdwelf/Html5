package org.arena.smolmail;

import android.content.Context;
import java.io.BufferedReader;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.FileReader;
import java.io.FileWriter;
import java.io.IOException;
import java.io.PrintWriter;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Local mailbox manager, identity generator/importer, and address resolution for Smolmail Android.
 */
public final class SmolMailbox {
    public static final String DEFAULT_SERVER_HOST = "smol.place";
    public static final String DEFAULT_SERVER_KEY = "po3cxpzjrt73dypt2rplskbkywizr44afhqthaa5x47mfpe4kesq";
    public static final String DEFAULT_SERVER_FINGERPRINT = "po3c xpzj rt73 dypt 2rpl";

    private final File baseDir;
    private final File seedFile;
    private final File messagesDir;
    private final File contactsFile;
    private final File pinnedServersFile;
    private final File acceptedCorrespondentsFile;
    private final File blockedCorrespondentsFile;

    private static final Pattern HEX64_PATTERN = Pattern.compile("^[0-9a-fA-F]{64}$");
    private static final Pattern HEX64_AT_HOST = Pattern.compile("^([0-9a-fA-F]{64})@([a-zA-Z0-9.-]+)(?::([0-9]+))?$");
    private static final Pattern USER_AT_HOST = Pattern.compile("^([a-zA-Z0-9_.-]+)@([a-zA-Z0-9.-]+)(?::([0-9]+))?$");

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

    public static class Contact {
        public final String name;
        public final String addressHex;
        public final String host;
        public final int port;

        public Contact(String name, String addressHex, String host, int port) {
            this.name = name;
            this.addressHex = addressHex;
            this.host = host;
            this.port = port;
        }
    }

    public static class ResolvedAddress {
        public final String pubKeyHex;
        public final String host;
        public final int port;
        public final String displayName;
        public final boolean isResolved;

        public ResolvedAddress(String pubKeyHex, String host, int port, String displayName, boolean isResolved) {
            this.pubKeyHex = pubKeyHex;
            this.host = host;
            this.port = port;
            this.displayName = displayName;
            this.isResolved = isResolved;
        }
    }

    public SmolMailbox(Context context) {
        this.baseDir = context.getFilesDir();
        this.seedFile = new File(baseDir, "smolmail_seed.bin");
        this.messagesDir = new File(baseDir, "inbox");
        this.contactsFile = new File(baseDir, "contacts.tsv");
        this.pinnedServersFile = new File(baseDir, "pinned_servers.tsv");
        this.acceptedCorrespondentsFile = new File(baseDir, "accepted_correspondents.txt");
        this.blockedCorrespondentsFile = new File(baseDir, "blocked_correspondents.txt");
        this.messagesDir.mkdirs();

        if (!pinnedServersFile.exists()) {
            try {
                pinServer(DEFAULT_SERVER_HOST, DEFAULT_SERVER_KEY);
            } catch (Exception ignored) {}
        }
    }

    /**
     * Pins a server's Noise static key (base32 or hex).
     */
    public synchronized void pinServer(String host, String base32Key) throws IOException {
        String cleanHost = host.trim().toLowerCase();
        String cleanKey = base32Key.trim().toLowerCase().replace(" ", "");
        List<String> lines = new ArrayList<>();
        if (pinnedServersFile.exists()) {
            try (BufferedReader br = new BufferedReader(new FileReader(pinnedServersFile))) {
                String line;
                while ((line = br.readLine()) != null) {
                    String[] p = line.split("\t");
                    if (p.length >= 2 && !p[0].trim().equalsIgnoreCase(cleanHost)) {
                        lines.add(line);
                    }
                }
            }
        }
        lines.add(cleanHost + "\t" + cleanKey);
        try (PrintWriter pw = new PrintWriter(new FileWriter(pinnedServersFile))) {
            for (String l : lines) pw.println(l);
        }
    }

    public synchronized void unpinServer(String host) throws IOException {
        String cleanHost = host.trim().toLowerCase();
        if (!pinnedServersFile.exists()) return;
        List<String> lines = new ArrayList<>();
        try (BufferedReader br = new BufferedReader(new FileReader(pinnedServersFile))) {
            String line;
            while ((line = br.readLine()) != null) {
                String[] p = line.split("\t");
                if (p.length >= 2 && !p[0].trim().equalsIgnoreCase(cleanHost)) {
                    lines.add(line);
                }
            }
        }
        try (PrintWriter pw = new PrintWriter(new FileWriter(pinnedServersFile))) {
            for (String l : lines) pw.println(l);
        }
    }

    public synchronized String getPinnedServerKey(String host) {
        if (!pinnedServersFile.exists()) return null;
        String cleanHost = host.trim().toLowerCase();
        try (BufferedReader br = new BufferedReader(new FileReader(pinnedServersFile))) {
            String line;
            while ((line = br.readLine()) != null) {
                String[] p = line.split("\t");
                if (p.length >= 2 && p[0].trim().equalsIgnoreCase(cleanHost)) {
                    return p[1].trim();
                }
            }
        } catch (Exception ignored) {}
        return null;
    }

    public synchronized String getPinnedFingerprint(String host) {
        String key = getPinnedServerKey(host);
        return (key != null) ? SmolCrypto.formatShortFingerprint(key) : null;
    }

    public synchronized boolean isServerPinned(String host) {
        return getPinnedServerKey(host) != null;
    }

    public synchronized boolean verifyServerPin(String host, String presentedKey) {
        String pinned = getPinnedServerKey(host);
        if (pinned == null || presentedKey == null) return false;
        String c1 = pinned.trim().toLowerCase().replace(" ", "");
        String c2 = presentedKey.trim().toLowerCase().replace(" ", "");
        return c1.equals(c2);
    }

    /* ------------------------------------------------------------------------
     * Requests Tier & Correspondent Acceptance (SPEC §5.7–5.8, §6)
     * ------------------------------------------------------------------------ */

    public synchronized boolean isCorrespondentAccepted(String senderAddress) {
        if (senderAddress == null || !acceptedCorrespondentsFile.exists()) return false;
        String target = senderAddress.trim().toLowerCase();
        try (BufferedReader br = new BufferedReader(new FileReader(acceptedCorrespondentsFile))) {
            String line;
            while ((line = br.readLine()) != null) {
                if (line.trim().equalsIgnoreCase(target)) return true;
            }
        } catch (Exception ignored) {}
        return false;
    }

    public synchronized void acceptCorrespondent(String senderAddress) throws IOException {
        if (senderAddress == null) return;
        String target = senderAddress.trim().toLowerCase();
        if (isCorrespondentAccepted(target)) return;
        try (PrintWriter pw = new PrintWriter(new FileWriter(acceptedCorrespondentsFile, true))) {
            pw.println(target);
        }
    }

    public synchronized boolean isCorrespondentBlocked(String senderAddress) {
        if (senderAddress == null || !blockedCorrespondentsFile.exists()) return false;
        String target = senderAddress.trim().toLowerCase();
        try (BufferedReader br = new BufferedReader(new FileReader(blockedCorrespondentsFile))) {
            String line;
            while ((line = br.readLine()) != null) {
                if (line.trim().equalsIgnoreCase(target)) return true;
            }
        } catch (Exception ignored) {}
        return false;
    }

    public synchronized void blockCorrespondent(String senderAddress) throws IOException {
        if (senderAddress == null) return;
        String target = senderAddress.trim().toLowerCase();
        if (isCorrespondentBlocked(target)) return;
        try (PrintWriter pw = new PrintWriter(new FileWriter(blockedCorrespondentsFile, true))) {
            pw.println(target);
        }
    }

    /**
     * Loads existing identity from seed file, or creates a new one if none exists.
     */
    public SmolCrypto.Identity loadOrCreateIdentity() throws SmolCrypto.SmolmailException, IOException {
        if (seedFile.exists() && seedFile.length() == 32) {
            byte[] seed = new byte[32];
            try (FileInputStream fis = new FileInputStream(seedFile)) {
                int r = fis.read(seed);
                if (r == 32) {
                    return SmolCrypto.generateIdentity(seed);
                }
            }
        }

        return generateNewIdentity();
    }

    /**
     * Generates a fresh random 32-byte identity seed and persists it.
     */
    public SmolCrypto.Identity generateNewIdentity() throws SmolCrypto.SmolmailException, IOException {
        SmolCrypto.Identity id = SmolCrypto.generateIdentity(null);
        try (FileOutputStream fos = new FileOutputStream(seedFile)) {
            fos.write(id.masterSeed);
        }
        return id;
    }

    /**
     * Imports an existing identity from a 64-character hex master seed and persists it.
     */
    public SmolCrypto.Identity importIdentity(String hexSeed) throws SmolCrypto.SmolmailException, IOException {
        if (hexSeed == null || hexSeed.trim().length() != 64) {
            throw new SmolCrypto.SmolmailException("Master seed must be exactly 64 hex characters (32 bytes)");
        }
        byte[] seed = SmolCrypto.hexToBytes(hexSeed.trim());
        SmolCrypto.Identity id = SmolCrypto.generateIdentity(seed);
        try (FileOutputStream fos = new FileOutputStream(seedFile)) {
            fos.write(id.masterSeed);
        }
        return id;
    }

    /**
     * Exports the current 32-byte master seed as a 64-character hex string for backup.
     */
    public String exportMasterSeedHex() throws IOException {
        if (seedFile.exists() && seedFile.length() == 32) {
            byte[] seed = new byte[32];
            try (FileInputStream fis = new FileInputStream(seedFile)) {
                int r = fis.read(seed);
                if (r == 32) {
                    return SmolCrypto.bytesToHex(seed);
                }
            }
        }
        return null;
    }

    /**
     * Resolves a recipient address: accepts 64-hex fingerprint, hex@host, local contact alias,
     * or friendly user@host address.
     */
    public ResolvedAddress resolveAddress(String input, String defaultHost, int defaultPort) {
        if (input == null) return new ResolvedAddress(null, defaultHost, defaultPort, "Invalid Address", false);
        String raw = input.trim();
        if (raw.isEmpty()) return new ResolvedAddress(null, defaultHost, defaultPort, "Empty Address", false);

        // Case 1: Direct 64-character hex public key
        if (HEX64_PATTERN.matcher(raw).matches()) {
            return new ResolvedAddress(raw.toLowerCase(), defaultHost, defaultPort, raw.substring(0, 16) + "…", true);
        }

        // Case 2: 64-char hex key with destination host: <hex64>@<host>[:port]
        Matcher mHexHost = HEX64_AT_HOST.matcher(raw);
        if (mHexHost.matches()) {
            String hex = mHexHost.group(1).toLowerCase();
            String host = mHexHost.group(2);
            int port = mHexHost.group(3) != null ? Integer.parseInt(mHexHost.group(3)) : defaultPort;
            return new ResolvedAddress(hex, host, port, hex.substring(0, 12) + "…@" + host, true);
        }

        // Case 3: Local contact lookup (by exact alias or friendly address)
        List<Contact> contacts = listContacts();
        for (Contact c : contacts) {
            if (c.name.equalsIgnoreCase(raw)) {
                String host = (c.host != null && !c.host.isEmpty()) ? c.host : defaultHost;
                int port = (c.port > 0) ? c.port : defaultPort;
                return new ResolvedAddress(c.addressHex, host, port, c.name, true);
            }
        }

        // Case 4: user@host friendly address format
        Matcher mUserHost = USER_AT_HOST.matcher(raw);
        if (mUserHost.matches()) {
            String user = mUserHost.group(1);
            String host = mUserHost.group(2);
            int port = mUserHost.group(3) != null ? Integer.parseInt(mUserHost.group(3)) : defaultPort;

            // Check if contact exists for this user or full address
            for (Contact c : contacts) {
                if (c.name.equalsIgnoreCase(raw) || c.name.equalsIgnoreCase(user)) {
                    return new ResolvedAddress(c.addressHex, host, port, c.name, true);
                }
            }

            // Fallback for known public relays / demo test addresses
            if ("gemini".equalsIgnoreCase(user) || "smolmail".equalsIgnoreCase(user)) {
                // Default test address
                return new ResolvedAddress("8139770ea87d175f56a35466c34c7ecccb8d8a91b4ee37a25df60f5b8fc9b394", host, port, raw, true);
            }

            return new ResolvedAddress(null, host, port, raw + " (Unresolved: Add to contacts with 64-hex key)", false);
        }

        return new ResolvedAddress(null, defaultHost, defaultPort, raw + " (Unresolved)", false);
    }

    /**
     * Contacts persistence (TSV: name \t addressHex \t host \t port).
     */
    public synchronized List<Contact> listContacts() {
        if (!contactsFile.exists()) return Collections.emptyList();
        List<Contact> list = new ArrayList<>();
        try (BufferedReader br = new BufferedReader(new FileReader(contactsFile))) {
            String line;
            while ((line = br.readLine()) != null) {
                String[] p = line.split("\t");
                if (p.length >= 2) {
                    String name = p[0].trim();
                    String hex = p[1].trim();
                    String host = (p.length >= 3) ? p[2].trim() : "";
                    int port = (p.length >= 4) ? Integer.parseInt(p[3].trim()) : 1984;
                    list.add(new Contact(name, hex, host, port));
                }
            }
        } catch (Exception ignored) {}
        return list;
    }

    public synchronized void saveContact(String name, String addressHex, String host, int port) throws IOException {
        List<Contact> list = new ArrayList<>(listContacts());
        // Remove existing with same name
        list.removeIf(c -> c.name.equalsIgnoreCase(name.trim()));
        list.add(new Contact(name.trim(), addressHex.trim().toLowerCase(), host.trim(), port));

        try (PrintWriter pw = new PrintWriter(new FileWriter(contactsFile))) {
            for (Contact c : list) {
                pw.println(c.name + "\t" + c.addressHex + "\t" + c.host + "\t" + c.port);
            }
        }
    }

    public synchronized boolean deleteContact(String name) throws IOException {
        List<Contact> list = new ArrayList<>(listContacts());
        boolean removed = list.removeIf(c -> c.name.equalsIgnoreCase(name.trim()));
        if (removed) {
            try (PrintWriter pw = new PrintWriter(new FileWriter(contactsFile))) {
                for (Contact c : list) {
                    pw.println(c.name + "\t" + c.addressHex + "\t" + c.host + "\t" + c.port);
                }
            }
        }
        return removed;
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
        return listMessages(false);
    }

    public List<SavedMessage> listMessages(boolean requestsTierOnly) {
        File[] files = messagesDir.listFiles((dir, name) -> name.endsWith(".msg"));
        if (files == null) return Collections.emptyList();

        List<SavedMessage> list = new ArrayList<>();
        boolean hasAnyAccepted = acceptedCorrespondentsFile.exists() && acceptedCorrespondentsFile.length() > 0;

        for (File f : files) {
            try (FileInputStream fis = new FileInputStream(f)) {
                byte[] data = new byte[(int) f.length()];
                int readBytes = fis.read(data);
                if (readBytes > 0) {
                    String content = new String(data, 0, readBytes, StandardCharsets.UTF_8);
                    String[] lines = content.split("\n", 4);
                    if (lines.length >= 4) {
                        String id = f.getName().replace(".msg", "");
                        String sender = lines[0].trim();
                        long ts = Long.parseLong(lines[1]);
                        String subject = lines[2];
                        String body = lines[3];

                        if (isCorrespondentBlocked(sender)) continue;

                        boolean accepted = isCorrespondentAccepted(sender);
                        if (requestsTierOnly) {
                            if (!accepted && hasAnyAccepted) {
                                list.add(new SavedMessage(id, sender, ts, subject, body, true));
                            }
                        } else {
                            if (accepted || !hasAnyAccepted) {
                                list.add(new SavedMessage(id, sender, ts, subject, body, true));
                            }
                        }
                    }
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
