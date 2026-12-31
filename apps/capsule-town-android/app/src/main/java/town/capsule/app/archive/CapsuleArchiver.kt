package town.capsule.app.archive

import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import java.io.ByteArrayOutputStream
import java.util.Base64

/**
 * Produces the deploy payload: base64(gzip(tar)) over a [CapsuleSource].
 * Mirrors `captown publish`: sorted entries, .capsuleignore applied, symlinks
 * and non-whitelisted dotfiles skipped, 50 MiB uncompressed ceiling.
 */
class CapsuleArchiver(
    private val source: CapsuleSource,
    private val maxUncompressedBytes: Long = ArchivePlanner.MAX_UNCOMPRESSED,
) {

    sealed interface Progress {
        data class File(val path: String) : Progress
        data class Done(val base64: String, val fileCount: Int, val bytes: Long) : Progress
        data class Failed(val reason: String) : Progress
    }

    suspend fun archive(onProgress: (Progress) -> Unit = {}): Progress = withContext(Dispatchers.IO) {
        val ignore = IgnoreMatcher(source.readIgnoreFile())
        val collected = ArrayList<TreeNode>()
        val queue = ArrayDeque<String>().apply { add("") }
        var total = 0L
        var visited = 0

        while (queue.isNotEmpty()) {
            if (visited++ > MAX_DIRECTORIES) return@withContext Progress.Failed("Tree too deep or too wide")
            val dir = queue.removeFirst()
            val children = runCatching { source.list(dir) }
                .getOrElse { return@withContext Progress.Failed("Cannot read '$dir': ${it.message}") }

            for (child in children) {
                if (!ArchiveRules.hiddenAllowed(child.path)) continue
                if (ignore.isIgnored(child.path, child.isDirectory)) continue
                if (child.isDirectory) {
                    if (dirDepth(child.path) < MAX_DEPTH) queue.add(child.path)
                } else {
                    total += child.size
                    if (total > maxUncompressedBytes) {
                        return@withContext Progress.Failed(
                            "Capsule exceeds ${maxUncompressedBytes / 1024 / 1024} MiB uncompressed",
                        )
                    }
                }
                collected += child
            }
        }

        val policy = PlanPolicy(maxUncompressedBytes = maxUncompressedBytes)
        when (val plan = ArchivePlanner.plan(collected, ignore, policy)) {
            is PlanResult.Rejected -> Progress.Failed(plan.reason)
            is PlanResult.Ok -> {
                val byPath = collected.associateBy { it.path }
                val buffer = ByteArrayOutputStream()
                Base64.getEncoder().wrap(buffer).use { base64Out ->
                    TarWriter.write(
                        entries = plan.entries,
                        out = base64Out,
                        open = { entry -> source.open(byPath.getValue(entry.path)) },
                        onEntry = { if (!it.isDirectory) onProgress(Progress.File(it.path)) },
                    )
                }
                val fileCount = plan.entries.count { !it.isDirectory }
                Progress.Done(buffer.toString(Charsets.US_ASCII), fileCount, total)
            }
        }
    }

    private fun dirDepth(path: String) = path.count { it == '/' }

    private companion object {
        const val MAX_DEPTH = 16
        const val MAX_DIRECTORIES = 5_000
    }
}