package town.capsule.app.archive

import java.io.File
import java.io.InputStream
import java.nio.file.Files

class FileCapsuleSource(private val root: File) : CapsuleSource {

    private val byPath = HashMap<String, File>()

    override fun list(relativeDir: String): List<TreeNode> {
        val dir = if (relativeDir.isEmpty()) root else File(root, relativeDir)
        return dir.listFiles()?.mapNotNull { file ->
            if (Files.isSymbolicLink(file.toPath())) return@mapNotNull null
            val path = if (relativeDir.isEmpty()) file.name else "$relativeDir/${file.name}"
            byPath[path] = file
            TreeNode(path, file.isDirectory, if (file.isDirectory) 0L else file.length(), file.lastModified())
        } ?: emptyList()
    }

    override fun open(node: TreeNode): InputStream = byPath.getValue(node.path).inputStream()

    override fun readIgnoreFile(): List<String> =
        File(root, ".capsuleignore").takeIf { it.isFile }?.readLines() ?: emptyList()
}