package town.capsule.app.archive

import android.content.Context
import android.net.Uri
import androidx.documentfile.provider.DocumentFile
import java.io.InputStream

/**
 * SAF implementation. DocumentFile flattens symlinks, so symlinked entries
 * simply appear as their target type — acceptable, the CLI skips them anyway.
 */
class SafCapsuleSource(context: Context, treeUri: Uri) : CapsuleSource {

    private val resolver = context.contentResolver
    private val root = DocumentFile.fromTreeUri(context, treeUri)
        ?: throw IllegalArgumentException("Cannot open tree $treeUri")
    private val byPath = HashMap<String, DocumentFile>()

    override fun list(relativeDir: String): List<TreeNode> {
        val dir = if (relativeDir.isEmpty()) root else byPath[relativeDir] ?: return emptyList()
        return dir.listFiles().mapNotNull { child ->
            val name = child.name ?: return@mapNotNull null
            val path = if (relativeDir.isEmpty()) name else "$relativeDir/$name"
            byPath[path] = child
            TreeNode(path, child.isDirectory, if (child.isDirectory) 0L else child.length(), child.lastModified())
        }
    }

    override fun open(node: TreeNode): InputStream =
        resolver.openInputStream(byPath.getValue(node.path).uri)
            ?: throw IllegalStateException("Cannot open ${node.path}")

    override fun readIgnoreFile(): List<String> {
        val file = root.findFile(".capsuleignore")?.takeIf { it.isFile } ?: return emptyList()
        return resolver.openInputStream(file.uri)?.bufferedReader()?.use { it.readLines() } ?: emptyList()
    }
}