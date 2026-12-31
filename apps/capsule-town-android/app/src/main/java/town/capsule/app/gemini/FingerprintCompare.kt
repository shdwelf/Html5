package town.capsule.app.gemini

enum class ComparisonVerdict {
    MATCH,
    DIFFER,
    PARTIAL,
}

data class ParsedFingerprint(
    val canonical: String,
    val pairs: List<String>,
)

data class ComparisonResult(
    val verdict: ComparisonVerdict,
    val mismatched: Int,
    val firstMismatch: Int? = null,
)

object FingerprintCompare {
    fun parse(input: String): ParsedFingerprint? {
        val trimmed = input.trim()
        if (trimmed.isEmpty()) return null

        // Try base64
        val b64 = try {
            val bytes = java.util.Base64.getDecoder().decode(trimmed)
            if (bytes.size in 16..32) {
                val pairs = bytes.map { "%02X".format(it) }
                return ParsedFingerprint(pairs.joinToString(":"), pairs)
            }
            null
        } catch (_: Exception) {
            null
        }

        // Strip prefixes like "SHA256:", "sha-256 = ", etc.
        var cleaned = trimmed
        val prefixIdx = cleaned.indexOfAny(charArrayOf(':', '='))
        if (prefixIdx != -1 && cleaned.substring(0, prefixIdx).contains("sha", ignoreCase = true)) {
            cleaned = cleaned.substring(prefixIdx + 1).trim()
        }

        val hexOnly = cleaned.uppercase().filter { it in '0'..'9' || it in 'A'..'F' }
        if (hexOnly.length < 32 || hexOnly.length > 64 || hexOnly.length % 2 != 0) {
            return null
        }
        val pairs = hexOnly.chunked(2)
        return ParsedFingerprint(pairs.joinToString(":"), pairs)
    }

    fun compare(parsed: ParsedFingerprint, actualCanonical: String): ComparisonResult {
        val actualPairs = actualCanonical.uppercase().split(':').map { it.trim() }
        val expectedPairs = parsed.pairs

        if (expectedPairs.size < actualPairs.size) {
            val partialMatch = expectedPairs.indices.all { expectedPairs[it] == actualPairs[it] }
            if (partialMatch) {
                return ComparisonResult(ComparisonVerdict.PARTIAL, 0, null)
            }
        }

        var mismatched = 0
        var firstMismatch: Int? = null
        val len = minOf(expectedPairs.size, actualPairs.size)
        for (i in 0 until len) {
            if (expectedPairs[i] != actualPairs[i]) {
                mismatched++
                if (firstMismatch == null) firstMismatch = i
            }
        }
        mismatched += (maxOf(expectedPairs.size, actualPairs.size) - len)
        if (mismatched > 0 && firstMismatch == null) {
            firstMismatch = len
        }

        val verdict = if (mismatched == 0 && expectedPairs.size == actualPairs.size) {
            ComparisonVerdict.MATCH
        } else {
            ComparisonVerdict.DIFFER
        }

        return ComparisonResult(verdict, mismatched, firstMismatch)
    }
}
