package town.capsule.app.archive

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class ArchivePlannerTest {

    private fun node(path: String, dir: Boolean = false, size: Long = 1) =
        TreeNode(path, dir, size, 0L)

    private fun paths(nodes: List<TreeNode>, patterns: List<String> = emptyList()): List<String> {
        val result = ArchivePlanner.plan(nodes, IgnoreMatcher(patterns))
        return (result as PlanResult.Ok).entries.map { it.path }
    }

    @Test fun `root-only whitelist keeps root dotfiles and drops nested ones`() {
        val kept = paths(listOf(node(".404.gmi"), node(".counter"), node("log/.404.gmi"), node("log/.counter")))
        assertEquals(listOf(".404.gmi", ".counter"), kept)
    }

    @Test fun `any-depth whitelist keeps feed markers`() {
        val kept = paths(listOf(node(".feed"), node("log/.feed"), node(".directory-listing-ok")))
        assertEquals(listOf(".directory-listing-ok", ".feed", "log/.feed"), kept)
    }

    @Test fun `ordinary dotfiles are dropped`() {
        val kept = paths(listOf(node(".capsuleignore"), node(".hidden.gmi"), node("index.gmi")))
        assertEquals(listOf("index.gmi"), kept)
    }

    @Test fun `hidden ancestor drops descendants`() {
        val kept = paths(listOf(node(".drafts", dir = true), node(".drafts/a.gmi"), node("index.gmi")))
        assertEquals(listOf("index.gmi"), kept)
    }

    @Test fun `ignored directory drops its contents`() {
        val nodes = listOf(node("private", dir = true), node("private/secret.gmi"), node("index.gmi"))
        assertEquals(listOf("index.gmi"), paths(nodes, listOf("private/")))
    }

    @Test fun `entries are sorted by path`() {
        val kept = paths(listOf(node("z.gmi"), node("a.gmi"), node("m/b.gmi"), node("m", dir = true)))
        assertEquals(listOf("a.gmi", "m", "m/b.gmi", "z.gmi"), kept)
    }

    @Test fun `directory entries can be suppressed`() {
        val result = ArchivePlanner.plan(
            listOf(node("img", dir = true), node("index.gmi")),
            IgnoreMatcher(emptyList()),
            PlanPolicy(emitDirectoryEntries = false),
        )
        assertEquals(listOf("index.gmi"), (result as PlanResult.Ok).entries.map { it.path })
    }

    @Test fun `cap rejects oversized capsule`() {
        val result = ArchivePlanner.plan(
            listOf(node("a.gmi", size = 60)),
            IgnoreMatcher(emptyList()),
            PlanPolicy(maxUncompressedBytes = 50),
        )
        assertTrue(result is PlanResult.Rejected)
    }

    @Test fun `missing index warns without rejecting`() {
        val result = ArchivePlanner.plan(listOf(node("about.gmi")), IgnoreMatcher(emptyList()))
        val ok = result as PlanResult.Ok
        assertTrue(ok.warnings.any { it.contains("index.gmi") })
        assertFalse(ok.entries.isEmpty())
    }

    @Test fun `bad paths are rejected`() {
        listOf("/abs.gmi", "a//b.gmi", "../x.gmi").forEach { bad ->
            assertTrue("expected reject for $bad", ArchivePlanner.plan(listOf(node(bad)), IgnoreMatcher(emptyList())) is PlanResult.Rejected)
        }
    }
}