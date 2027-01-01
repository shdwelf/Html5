package town.capsule.app.archive

data class PlanEntry(
    val path: String,
    val isDirectory: Boolean,
    val size: Long,
    val lastModified: Long,
)

data class PlanPolicy(
    val emitDirectoryEntries: Boolean = true,
    val maxUncompressedBytes: Long = ArchivePlanner.MAX_UNCOMPRESSED,
)

sealed interface PlanResult {
    data class Ok(val entries: List<PlanEntry>, val warnings: List<String> = emptyList()) : PlanResult
    data class Rejected(val reason: String) : PlanResult
}

object ArchiveRules {
    val ROOT_WHITELIST = setOf(".404.gmi", ".counter")
    val ANY_DEPTH_WHITELIST = setOf(".feed", ".directory-listing-ok")

    fun hiddenAllowed(path: String): Boolean {
        val segments = path.split('/')
        for (i in segments.indices) {
            val seg = segments[i]
            if (seg.startsWith('.')) {
                if (i == 0 && (seg in ROOT_WHITELIST || seg in ANY_DEPTH_WHITELIST)) {
                    continue
                }
                if (i > 0 && seg in ANY_DEPTH_WHITELIST) {
                    continue
                }
                return false
            }
        }
        return true
    }
}

object ArchivePlanner {
    const val MAX_UNCOMPRESSED: Long = 50L * 1024 * 1024

    fun plan(
        nodes: List<TreeNode>,
        ignore: IgnoreMatcher,
        policy: PlanPolicy = PlanPolicy(),
    ): PlanResult {
        // Validate paths
        for (node in nodes) {
            val path = node.path
            if (path.startsWith('/') || path.contains("//") || path.split('/').contains("..")) {
                return PlanResult.Rejected("Bad path: $path")
            }
        }

        val sortedNodes = nodes.sortedBy { it.path }
        val ignoredDirs = mutableSetOf<String>()
        val candidateEntries = mutableListOf<PlanEntry>()
        var totalBytes = 0L

        for (node in sortedNodes) {
            val path = node.path
            val parent = path.substringBeforeLast('/', "")
            if (parent.isNotEmpty() && ignoredDirs.any { parent == it || parent.startsWith("$it/") }) {
                continue
            }
            if (!ArchiveRules.hiddenAllowed(path)) {
                if (node.isDirectory) ignoredDirs.add(path)
                continue
            }
            if (ignore.isIgnored(path, node.isDirectory)) {
                if (node.isDirectory) ignoredDirs.add(path)
                continue
            }
            if (node.isDirectory) {
                if (policy.emitDirectoryEntries) {
                    candidateEntries.add(PlanEntry(path, true, 0L, node.lastModified))
                }
            } else {
                totalBytes += node.size
                if (totalBytes > policy.maxUncompressedBytes) {
                    return PlanResult.Rejected("Capsule exceeds ${policy.maxUncompressedBytes} bytes uncompressed")
                }
                candidateEntries.add(PlanEntry(path, false, node.size, node.lastModified))
            }
        }

        val warnings = mutableListOf<String>()
        if (candidateEntries.none { !it.isDirectory && it.path == "index.gmi" }) {
            warnings.add("Capsule is missing index.gmi at root")
        }

        return PlanResult.Ok(candidateEntries.sortedBy { it.path }, warnings)
    }
}
