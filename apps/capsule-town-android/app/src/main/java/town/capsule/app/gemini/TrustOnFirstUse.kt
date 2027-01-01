package town.capsule.app.gemini

import android.content.Context
import java.security.MessageDigest
import java.security.cert.X509Certificate

/**
 * SHA-256 fingerprint pinning per host, first-write-wins.
 * capsule.town serves self-signed certs, so this is the only trust anchor.
 */
class TrustOnFirstUse(context: Context) {

    private val prefs = context.getSharedPreferences("gemini_pins", Context.MODE_PRIVATE)

    fun fingerprint(cert: X509Certificate): String =
        MessageDigest.getInstance("SHA-256").digest(cert.encoded)
            .joinToString(":") { "%02X".format(it) }

    fun pinned(host: String): String? = prefs.getString(host, null)

    fun pin(host: String, fingerprint: String) {
        prefs.edit().putString(host, fingerprint).apply()
    }

    fun clear(host: String) {
        prefs.edit().remove(host).apply()
    }
}