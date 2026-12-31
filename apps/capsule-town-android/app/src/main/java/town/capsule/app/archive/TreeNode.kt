package town.capsule.app.archive

/** One entry discovered in the capsule tree. `path` is relative and '/'-separated. */
data class TreeNode(
    val path: String,
    val isDirectory: Boolean,
    val size: Long,
    val lastModified: Long,
)

/**
 * Byte access abstraction so the archiver runs identically over SAF (device)
 * and a plain File tree (JVM tests). Symlinks are skipped by both implementations.
 */
interface CapsuleSource {
    /** Children of [relativeDir]; "" is the capsule root. Unordered. */
    fun list(relativeDir: String): List<TreeNode>
    fun open(node: TreeNode): java.io.InputStream
    fun readIgnoreFile(): List<String>
}