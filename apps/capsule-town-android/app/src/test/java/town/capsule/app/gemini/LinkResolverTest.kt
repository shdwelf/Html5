package town.capsule.app.gemini

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

class LinkResolverTest {

    private val base = GeminiUrl("capsule.town", 1965, "/log/2026/post.gmi")

    @Test fun `absolute gemini url passes through`() {
        assertEquals("gemini://other.example/x", LinkResolver.resolve(base, "gemini://other.example/x")?.render())
    }

    @Test fun `root relative resolves against host`() {
        assertEquals("/about.gmi", LinkResolver.resolve(base, "/about.gmi")?.path)
    }

    @Test fun `sibling and parent relatives resolve`() {
        assertEquals("/log/2026/next.gmi", LinkResolver.resolve(base, "next.gmi")?.path)
        assertEquals("/log/archive.gmi", LinkResolver.resolve(base, "../archive.gmi")?.path)
    }

    @Test fun `query only keeps the path`() {
        assertEquals("/log/2026/post.gmi?hello", LinkResolver.resolve(base, "?hello")?.path)
    }

    @Test fun `parent above root is clamped`() {
        assertEquals("/a.gmi", LinkResolver.resolve(GeminiUrl("h", 1965, "/x.gmi"), "../../../a.gmi")?.path)
    }

    @Test fun `non gemini schemes return null`() {
        assertNull(LinkResolver.resolve(base, "https://example.com/"))
        assertNull(LinkResolver.resolve(base, "mailto:hello@capsule.town"))
    }
}