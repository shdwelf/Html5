package town.capsule.app.gemini

import android.content.Context
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.serialization.json.Json
import java.security.MessageDigest
import java.security.cert.X509Certificate

/**
 * TOFU pin store: SHA-256 fingerprint per host, first-write-wins.
 * One JSON blob in SharedPreferences so export/import round-trips exactly.
 */
class PinStore(context: Context) {

    private val prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
    private val json = Json { ignoreUnknownKeys = true }
    private val _pins = MutableStateFlow(load())
    val pins: StateFlow<List<PinRecord>> = _pins.asStateFlow()

    fun pinned(host: String): String? = _pins.value.firstOrNull { it.host == host }?.fingerprint

    fun record(host: String): PinRecord? = _pins.value.firstOrNull { it.host == host }

    @Synchronized
    fun pin(host: String, fingerprint: String, pinnedAt: Long = System.currentTimeMillis()) {
        val normalized = normalize(fingerprint) ?: return
        val next = _pins.value.filterNot { it.host == host } + PinRecord(host.lowercase(), normalized, pinnedAt)
        persist(next)
    }

    @Synchronized
    fun clear(host: String): Boolean {
        val next = _pins.value.filterNot { it.host == host.lowercase() }
        if (next.size == _pins.value.size) return false
        persist(next)
        return true
    }

    @Synchronized
    fun clearAll() = persist(emptyList())

    @Synchronized
    fun exportJson(): String = json.encodeToString(PinExport(pins = _pins.value.sortedBy { it.host }))

    @Synchronized
    fun importJson(raw: String, replaceConflicts: Boolean): ImportReport {
        val incoming = runCatching { json.decodeFromString<PinExport>(raw) }.getOrNull()
            ?: return ImportReport(0, 0, 0, 1)

        val next = _pins.value.associateBy { it.host }.toMutableMap()
        var added = 0
        var unchanged = 0
        var conflicts = 0
        var invalid = 0

        for (candidate in incoming.pins) {
            val host = candidate.host.trim().lowercase()
            val fingerprint = normalize(candidate.fingerprint)
            if (host.isEmpty() || fingerprint == null) { invalid++; continue }
            when (val existing = next[host]) {
                null -> { next[host] = PinRecord(host, fingerprint, candidate.pinnedAt.takeIf { it > 0 } ?: System.currentTimeMillis()); added++ }
                else -> when {
                    existing.fingerprint == fingerprint -> unchanged++
                    replaceConflicts -> { next[host] = PinRecord(host, fingerprint, System.currentTimeMillis()); conflicts++ }
                    else -> conflicts++
                }
            }
        }
        persist(next.values.sortedBy { it.host })
        return ImportReport(added, unchanged, conflicts, invalid)
    }

    fun fingerprint(cert: X509Certificate): String =
        MessageDigest.getInstance("SHA-256").digest(cert.encoded)
            .joinToString(":") { "%02X".format(it) }

    private fun load(): List<PinRecord> {
        val raw = prefs.getString(KEY, null) ?: return emptyList()
        return runCatching { json.decodeFromString<PinExport>(raw).pins }.getOrDefault(emptyList())
            .filter { normalize(it.fingerprint) != null }
            .sortedBy { it.host }
    }

    private fun persist(records: List<PinRecord>) {
        prefs.edit().putString(KEY, json.encodeToString(PinExport(pins = records))).apply()
        _pins.value = records
    }

    private fun normalize(fingerprint: String): String? {
        val hex = fingerprint.uppercase().filter { it in '0'..'9' || it in 'A'..'F' }
        if (hex.length != 64) return null
        return hex.chunked(2).joinToString(":")
    }

    private companion object {
        const val PREFS = "gemini_pins"
        const val KEY = "pins"
    }
}