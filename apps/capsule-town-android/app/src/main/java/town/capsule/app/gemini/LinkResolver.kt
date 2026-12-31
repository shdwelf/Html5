package town.capsule.app.gemini

/**
 * Resolves a Gemtext link target against the current URL, RFC 3986 style but
 * limited to what Gemini capsules actually emit. Returns null for non-gemini
 * schemes so the UI can hand those to an Intent.
 */
object LinkResolver {

    fun resolve(base: GeminiUrl, target: String): GeminiUrl? {
        val t = target.trim()
        if (t.isEmpty()) return null
        if (t.startsWith("gemini://")) return GeminiUrl.parse(t)
        if (t.contains("://") || t.startsWith("mailto:")) return null

        val (rawPath, rawQuery) = when {
            t.startsWith("//") -> return GeminiUrl.parse("gemini:$t")
            t.startsWith("?") -> base.path to t.removePrefix("?")
            else -> t.substringBefore('?') to t.substringAfter('?', "").ifEmpty { null }
        }

        val path = if (rawPath.startsWith("/")) rawPath else joinPath(base.path, rawPath)
        val query = rawQuery?.let { "?" + it } ?: ""
        return base.copy(path = path + query)
    }

    private fun joinPath(basePath: String, relative: String): String {
        val stack = basePath.substringBefore('?').split('/').toMutableList()
        stack.removeAt(stack.lastIndex)                       // drop the current file
        relative.split('/').forEach { seg ->
            when (seg) {
                "", "." -> Unit
                ".." -> if (stack.size > 1) stack.removeAt(stack.lastIndex)
                else -> stack.add(seg)
            }
        }
        return stack.joinToString("/").let { if (it.startsWith("/")) it else "/$it" }
    }
}