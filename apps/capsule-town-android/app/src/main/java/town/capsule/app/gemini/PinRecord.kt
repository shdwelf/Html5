package town.capsule.app.gemini

import kotlinx.serialization.Serializable

@Serializable
data class PinRecord(
    val host: String,
    val fingerprint: String,
    val pinnedAt: Long,
)

@Serializable
data class PinExport(val version: Int = 1, val pins: List<PinRecord>)

data class ImportReport(
    val added: Int,
    val unchanged: Int,
    val conflicts: Int,
    val invalid: Int,
)