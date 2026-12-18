package org.arena.xenadecoder;

import org.junit.Rule;
import org.junit.Test;
import org.junit.rules.TemporaryFolder;

import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.HashMap;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.util.zip.ZipEntry;
import java.util.zip.ZipFile;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertTrue;
import static org.junit.Assert.fail;

public class GraspGlDecoderTest {
    @Rule public TemporaryFolder temporary = new TemporaryFolder();

    @Test
    public void extractsAndVerifiesPinnedSneakersGraspLibrary() throws Exception {
        File repo = new File(System.getProperty("repoRoot", "../.."));
        File wrapper = new File(repo, "docs/xena/sneakers-grasp/exe/SNEAKERS.EXE_Binary.xena");
        assertTrue("committed .xena fixture missing", wrapper.isFile());
        File exe = temporary.newFile("SNEAKERS.EXE");
        XenaDecoder.Result decoded;
        try (InputStream input = new FileInputStream(wrapper); OutputStream output = new FileOutputStream(exe)) {
            decoded = XenaDecoder.decode(input, output);
        }
        assertEquals("SNEAKERS.EXE", decoded.outputName);
        assertEquals("d5738c9a4050d69ca205a03229dad1616d681fbc9312859be3e629f4b3905961", decoded.sha256);

        GraspGlDecoder.Info info = GraspGlDecoder.inspect(exe);
        assertEquals(121997L, info.libraryOffset);
        assertEquals(0xec70, info.keyWord);
        assertEquals(224, info.members.size());

        Reference reference = readReference(new File(repo, "docs/xena/sneakers-grasp/MANIFEST.json"));
        assertEquals(224, reference.members.size());
        File zip = new File(temporary.getRoot(), "gl.zip");
        GraspGlDecoder.extract(exe, zip, reference.exeHash, reference.members);
        assertTrue(zip.isFile());
        try (ZipFile archive = new ZipFile(zip)) {
            assertEquals(225, archive.size());
            ZipEntry asintro = archive.getEntry("asintro.txt");
            assertTrue(asintro != null);
            assertEquals("4184e79efdf783e8ebd1fb4bc57cd16cb7287b42ffe67cfa1d043de2d1ed9b68", sha256(archive.getInputStream(asintro)));
            String manifest = new String(archive.getInputStream(archive.getEntry("MANIFEST.json")).readAllBytes(), StandardCharsets.UTF_8);
            assertTrue(manifest.contains("\"verified_against_pinned_manifest\":true"));
            assertTrue(manifest.contains("\"key_word\":\"0xec70\""));
        }
    }

    @Test
    public void pinnedDigestMismatchFailsAndDeletesPartialZip() throws Exception {
        File repo = new File(System.getProperty("repoRoot", "../.."));
        File wrapper = new File(repo, "docs/xena/sneakers-grasp/exe/SNEAKERS.EXE_Binary.xena");
        File exe = temporary.newFile("SNEAKERS.EXE");
        try (InputStream input = new FileInputStream(wrapper); OutputStream output = new FileOutputStream(exe)) {
            XenaDecoder.decode(input, output);
        }
        Reference reference = readReference(new File(repo, "docs/xena/sneakers-grasp/MANIFEST.json"));
        reference.members.put("asintro.txt", "0".repeat(64));
        File zip = new File(temporary.getRoot(), "bad.zip");
        try {
            GraspGlDecoder.extract(exe, zip, reference.exeHash, reference.members);
            fail("Expected the pinned digest check to reject a modified expected hash");
        } catch (java.io.IOException expected) {
            assertTrue(expected.getMessage().contains("SHA-256 mismatch"));
        }
        assertFalse("partial archive must be removed", zip.exists());
    }

    private static final class Reference {
        String exeHash;
        Map<String, String> members = new HashMap<>();
    }

    private Reference readReference(File manifest) throws Exception {
        String json = new String(java.nio.file.Files.readAllBytes(manifest.toPath()), StandardCharsets.UTF_8);
        Pattern row = Pattern.compile("\\{\\s*\"name\"\\s*:\\s*\"([^\"]+)\"\\s*,\\s*\"xena_file\"\\s*:\\s*\"[^\"]+\"\\s*,\\s*\"length\"\\s*:\\s*\\d+\\s*,\\s*\"sha256\"\\s*:\\s*\"([0-9a-f]{64})\"", Pattern.DOTALL);
        Matcher matcher = row.matcher(json);
        Reference reference = new Reference();
        while (matcher.find()) {
            String name = matcher.group(1);
            String digest = matcher.group(2);
            if ("SNEAKERS.EXE".equals(name)) reference.exeHash = digest;
            else if (!"SNEAK.EXE".equals(name) && !"Sneakers_Promotional_Diskette.zip".equals(name))
                reference.members.put(name, digest);
        }
        assertTrue("pinned EXE digest missing", reference.exeHash != null);
        return reference;
    }

    private String sha256(InputStream input) throws Exception {
        try (InputStream in = input) {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            byte[] buffer = new byte[8192];
            int n;
            while ((n = in.read(buffer)) >= 0) if (n > 0) digest.update(buffer, 0, n);
            StringBuilder hex = new StringBuilder();
            for (byte b : digest.digest()) hex.append(String.format(java.util.Locale.ROOT, "%02x", b & 0xff));
            return hex.toString();
        }
    }
}
