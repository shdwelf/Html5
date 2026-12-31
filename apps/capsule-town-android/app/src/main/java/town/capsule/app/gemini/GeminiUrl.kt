package town.capsule.app.gemini

data class GeminiUrl(val host: String, val port: Int = 1965, val path: String = "/") {
    fun render(): String = "gemini://$host${if (port != 1965) ":$port" else ""}$path"

    companion object {
        fun parse(raw: String): GeminiUrl? {
            val trimmed = raw.trim()
            if (!trimmed.startsWith("gemini://")) return null
            val rest = trimmed.removePrefix("gemini://")
            val authority = rest.substringBefore('/')
            val path = rest.substringAfter('/', "").let { if (it.isEmpty()) "/" else "/$it" }
            val host = authority.substringBefore(':').lowercase()
            if (host.isBlank()) return null
            val port = authority.substringAfter(':', "1965").toIntOrNull() ?: return null
            return GeminiUrl(host, port, path)
        }
    }
}