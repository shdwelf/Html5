package town.capsule.app.archive

import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class IgnoreMatcherTest {

    @Test fun `dir-only pattern ignores directories only`() {
        val m = IgnoreMatcher(listOf("draft/"))
        assertTrue(m.isIgnored("draft", isDirectory = true))
        assertFalse(m.isIgnored("draft", isDirectory = false))
    }

    @Test fun `path-scoped pattern matches relative path`() {
        val m = IgnoreMatcher(listOf("log/private.gmi"))
        assertTrue(m.isIgnored("log/private.gmi", isDirectory = false))
        assertFalse(m.isIgnored("other/private.gmi", isDirectory = false))
    }

    @Test fun `filename pattern matches at any depth`() {
        val m = IgnoreMatcher(listOf("*.bak"))
        assertTrue(m.isIgnored("a/b/c.gmi.bak", isDirectory = false))
    }
}