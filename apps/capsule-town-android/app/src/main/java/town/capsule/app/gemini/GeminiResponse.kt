package town.capsule.app.gemini

import java.io.ByteArrayOutputStream
import java.io.InputStream

sealed interface GeminiResponse {
    data class Success(val meta: String, val body: ByteArray) : GeminiResponse
    data class Redirect(val status: Int, val target: String) : GeminiResponse
    data class Input(val prompt: String, val sensitive: Boolean) : GeminiResponse
    data class ClientCertRequired(val info: String) : GeminiResponse
    data class Failure(val status: Int, val message: String) : GeminiResponse
    data class CertPrompt(val host: String, val fingerprint: String) : GeminiResponse
    data class CertMismatch(val host: String, val pinned: String, val presented: String) : GeminiResponse

    companion object {
        private const val MAX_HEADER = 1024
        private const val MAX_BODY = 5 * 1024 * 1024

        fun parse(input: InputStream): GeminiResponse {
            val header = readHeader(input)
            val status = header.substringBefore(' ').toIntOrNull() ?: return Failure(0, "Malformed header")
            val meta = header.substringAfter(' ', "")
            return when (status) {
                in 20..29 -> {
                    val body = input.readCapped(MAX_BODY)
                    val mime = meta.substringBefore(';').trim()
                    if (mime.startsWith("text/")) Success(meta, body) else Success(meta, body)
                }
                in 30..39 -> Redirect(status, meta)
                10, 11 -> Input(meta, sensitive = status == 11)
                in 60..69 -> ClientCertRequired(meta)
                else -> Failure(status, meta)
            }
        }

        private fun readHeader(input: InputStream): String {
            val out = ByteArrayOutputStream()
            while (out.size() < MAX_HEADER) {
                val b = input.read()
                if (b == -1) break
                if (b == '\n'.code) break
                if (b != '\r'.code) out.write(b)
            }
            return out.toString("UTF-8")
        }

        private fun InputStream.readCapped(cap: Int): ByteArray {
            val out = ByteArrayOutputStream()
            val buf = ByteArray(16 * 1024)
            while (out.size() < cap) {
                val n = read(buf)
                if (n == -1) break
                out.write(buf, 0, n)
            }
            return out.toByteArray()
        }
    }
}