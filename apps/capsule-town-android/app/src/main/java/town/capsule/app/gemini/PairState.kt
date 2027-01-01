package town.capsule.app.gemini

import java.util.Base64

enum class PairState { MATCH, MISMATCH, MISSING }
enum class ComparisonVerdict { MATCH, DIFFER, PARTIAL }

data class ParsedFingerprint(val pairs: List<String>, val canonical: String)

data class Comparison(
    val states: List<PairState>,
    val verdict: ComparisonVerdict,
    val mismatched: Int,
    val firstMismatch: Int?,
)

/**
 * Parses an independently obtained fingerprint (published, mailed, in a TXT
 * record) and compares it with the one in hand. Accepts hex with any
 * separators, the openssl "SHA256:" prefix, and base64 of the raw digest.
 */
object FingerprintCompare {

    private const val PAIRS = 32
    private val PREFIX = Regex("""^(sha-?256|sha256)\s*[:=]\s*""", RegexOption.IGNORE_CASE)

    fun parse(raw: String): ParsedFingerprint? {
        val text = raw.trim().replace(PREFIX, "")
        if (text.isEmpty()) return null

        val hex = text.filter { it.isHexDigit() }
        if (hex.length == PAIRS * 2) return build(hex)

        val compact = text.filterNot { it.isWhitespace() || it == ':' || it == '-' || it == '.' }
        if (compact.length in 42..44) {
            val padded = compact + "=".repeat((4 - compact.length % 4) % 4)
            val bytes = runCatching { Base64.getDecoder().decode(padded) }.getOrNull()
            if (bytes?.size == PAIRS) return build(bytes.joinToString("") { "%02x".format(it) })
        }
        return null
    }

    fun compare(expected: ParsedFingerprint, actualCanonical: String): Comparison {
        val actual = actualCanonical.uppercase().split(':')
        val states = expected.pairs.mapIndexed { index, pair ->
            when {
                index >= actual.size -> PairState.MISSING
                actual[index].equals(pair, ignoreCase = true) -> PairState.MATCH
                else -> PairState.MISMATCH
            }
        }
        val mismatched = states.count { it != PairState.MATCH }
        val verdict = when {
            states.size < PAIRS -> ComparisonVerdict.PARTIAL
            mismatched == 0 -> ComparisonVerdict.MATCH
            else -> ComparisonVerdict.DIFFER
        }
        return Comparison(
            states = states,
            verdict = verdict,
            mismatched = mismatched,
            firstMismatch = states.indexOfFirst { it == PairState.MISMATCH }.takeIf { it >= 0 },
        )
    }

    private fun build(hex: String): ParsedFingerprint {
        val pairs = hex.uppercase().chunked(2)
        return ParsedFingerprint(pairs, pairs.joinToString(":"))
    }

    private fun Char.isHexDigit() = this in '0'..'9' || this in 'a'..'f' || this in 'A'..'F'
}