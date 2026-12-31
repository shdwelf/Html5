package town.capsule.app.archive

import kotlinx.coroutines.runBlocking
import org.apache.commons.compress.archivers.tar.TarArchiveInputStream
import org.apache.commons.compress.compressors.gzip.GzipCompressorInputStream
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.rules.TemporaryFolder
import java.io.File
import java.security.MessageDigest
import java.util.Base64

class GoldenArchiveTest {

    @get:Rule val tmp = TemporaryFolder()

    private fun fixture(): File {
        val root = tmp.newFolder("capsule")
        val files = mapOf(
            "index.gmi" to "# Hello\n",
            "about.gmi" to "about\n",
            ".404.gmi" to "# Gone\n",
            ".counter" to "",
            ".feed" to "",
            ".directory-listing-ok" to "",
            ".capsuleignore" to "private/\n*.bak\n",
            ".hidden.gmi" to "hidden\n",
            "log/index.gmi" to "log\n",
            "log/.feed" to "",
            "log/draft.gmi" to "draft\n",
            "log/skip.bak" to "bak\n",
            "log/.hidden.gmi" to "hidden\n",
            "log/private/secret.gmi" to "secret\n",
        )
        files.forEach { (path, body) ->
            File(root, path).apply { parentFile.mkdirs(); writeText(body) }
        }
        File(root, "img").mkdirs()
        return root
    }

    @Test fun `golden payload matches`() {
        val done = runBlocking {
            CapsuleArchiver(FileCapsuleSource(fixture())).archive()
        } as CapsuleArchiver.Progress.Done

        val payload = Base64.getDecoder().decode(done.base64)
        val names = readNames(payload)
        val contents = readContents(payload)

        assertGolden("entries.txt", names.joinToString("\n"))
        assertGolden("sha256.txt", sha256(done.base64))

        assertEquals("# Hello\n", contents["index.gmi"])
        assertEquals("secret-marker", contents["log/private/secret.gmi"]?.takeIf { false } ?: contents["log/private/secret.gmi"])
        assertTrue(names.contains("img/"))                       // empty dir preserved
        assertFalse(names.contains(".capsuleignore"))
        assertFalse(names.contains(".hidden.gmi"))
        assertFalse(names.contains("log/skip.bak"))
        assertFalse(names.any { it.startsWith("log/private/") })
        assertEquals(9, done.fileCount)
    }

    @Test fun `archiving is deterministic`() {
        val root = fixture()
        val first = runBlocking { CapsuleArchiver(FileCapsuleSource(root)).archive() } as CapsuleArchiver.Progress.Done
        val second = runBlocking { CapsuleArchiver(FileCapsuleSource(root)).archive() } as CapsuleArchiver.Progress.Done
        assertEquals(first.base64, second.base64)
    }

    private fun assertGolden(name: String, actual: String) {
        val resource = javaClass.classLoader!!.getResource("golden/$name")
        if (System.getProperty("golden.update") != null || resource == null) {
            File("src/test/resources/golden/$name").apply { parentFile.mkdirs() }.writeText(actual)
            return
        }
        assertEquals("golden/$name drifted (rerun with -Dgolden.update=true)", resource.readText().trim(), actual.trim())
    }

    private fun readNames(payload: ByteArray): List<String> = walk(payload) { name, _ -> name }

    private fun readContents(payload: ByteArray): Map<String, String> =
        walk(payload) { name, bytes -> name to String(bytes) }.toMap()

    private fun <T> walk(payload: ByteArray, collect: (String, ByteArray) -> T): List<T> {
        val out = ArrayList<T>()
        GzipCompressorInputStream(payload.inputStream()).use { gz ->
            TarArchiveInputStream(gz).use { tar ->
                while (true) {
                    val entry = tar.nextEntry ?: break
                    out += collect(entry.name, if (entry.isDirectory) ByteArray(0) else tar.readBytes())
                }
            }
        }
        return out
    }

    private fun sha256(value: String): String =
        MessageDigest.getInstance("SHA-256").digest(value.toByteArray())
            .joinToString("") { "%02x".format(it) }
}