package town.capsule.app.archive

import org.apache.commons.compress.archivers.tar.TarArchiveEntry
import org.apache.commons.compress.archivers.tar.TarArchiveOutputStream
import org.apache.commons.compress.compressors.gzip.GzipCompressorOutputStream
import org.apache.commons.compress.compressors.gzip.GzipParameters
import java.io.InputStream
import java.io.OutputStream
import java.nio.file.attribute.FileTime

/**
 * Deterministic tar.gz writer: uid/gid 0, empty owner names, fixed gzip mtime
 * by default. Directory entries are emitted with a trailing slash so empty
 * directories survive the round trip.
 */
object TarWriter {

    private const val MODE_DIR = 0b111_101_101  // 0755
    private const val MODE_FILE = 0b110_100_100 // 0644

    fun write(
        entries: List<PlanEntry>,
        out: OutputStream,
        open: (PlanEntry) -> InputStream,
        gzipMtime: Long = 0L,
        fixedMtime: Long? = null,
        onEntry: (PlanEntry) -> Unit = {},
    ) {
        val params = GzipParameters().apply {
            modificationTime = gzipMtime
            operatingSystem = 3 // Unix, so the header is stable across platforms
        }
        GzipCompressorOutputStream(out, params).use { gz ->
            TarArchiveOutputStream(gz).use { tar ->
                tar.setLongFileMode(TarArchiveOutputStream.LONGFILE_POSIX)
                tar.setBigNumberMode(TarArchiveOutputStream.BIGNUMBER_POSIX)
                tar.setAddPaxHeadersForNonAsciiNames(true)

                for (entry in entries) {
                    val name = if (entry.isDirectory) entry.path + "/" else entry.path
                    val archiveEntry = TarArchiveEntry(name).apply {
                        mode = if (entry.isDirectory) MODE_DIR else MODE_FILE
                        setModTime(FileTime.fromMillis(fixedMtime ?: entry.lastModified))
                        size = if (entry.isDirectory) 0L else entry.size
                        userId = 0
                        groupId = 0
                        userName = ""
                        groupName = ""
                    }
                    tar.putArchiveEntry(archiveEntry)
                    if (!entry.isDirectory) open(entry).use { it.copyTo(tar) }
                    tar.closeArchiveEntry()
                    onEntry(entry)
                }
                tar.finish()
            }
        }
    }
}