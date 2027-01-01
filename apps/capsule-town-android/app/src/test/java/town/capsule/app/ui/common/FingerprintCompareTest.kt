package town.capsule.app.ui.common

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Test
import town.capsule.app.gemini.ComparisonVerdict
import town.capsule.app.gemini.FingerprintCompare

class FingerprintCompareTest {

    private val pairs = List(32) { "%02X".format(it + 1) }
    private val canonical = pairs.joinToString(":")

    @Test fun `parses colon hex, bare hex and prefixed hex`() {
        assertNotNull(FingerprintCompare.parse(canonical))
        assertNotNull(FingerprintCompare.parse(canonical.replace(":", "")))
        assertNotNull(FingerprintCompare.parse("SHA256:${canonical.lowercase()}"))
        assertNotNull(FingerprintCompare.parse("sha-256 = $canonical"))
    }

    @Test fun `parses base64 digest`() {
        val raw = ByteArray(32) { (it + 1).toByte() }
        val encoded = java.util.Base64.getEncoder().encodeToString(raw)
        assertEquals(canonical, FingerprintCompare.parse(encoded)?.canonical)
    }

    @Test fun `rejects junk and short values`() {
        assertNull(FingerprintCompare.parse(""))
        assertNull(FingerprintCompare.parse("hello"))
        assertNull(FingerprintCompare.parse("AA:BB:CC"))
    }

    @Test fun `identical fingerprints match`() {
        val result = FingerprintCompare.compare(FingerprintCompare.parse(canonical)!!, canonical)
        assertEquals(ComparisonVerdict.MATCH, result.verdict)
        assertEquals(0, result.mismatched)
    }

    @Test fun `one differing pair is reported with its index`() {
        val altered = pairs.toMutableList().also { it[5] = "FF" }.joinToString(":")
        val result = FingerprintCompare.compare(FingerprintCompare.parse(altered)!!, canonical)
        assertEquals(ComparisonVerdict.DIFFER, result.verdict)
        assertEquals(1, result.mismatched)
        assertEquals(5, result.firstMismatch)
    }

    @Test fun `truncated input is partial`() {
        val short = pairs.take(16).joinToString(":")
        assertEquals(ComparisonVerdict.PARTIAL, FingerprintCompare.compare(FingerprintCompare.parse(short)!!, canonical).verdict)
    }
}
