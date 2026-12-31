package town.capsule.app.archive

/**
 * Faithful port of the CLI's .capsuleignore matching.
 * Keep this file free of Android imports — it is unit-tested on the JVM.
 */
class IgnoreMatcher(patterns: List<String>) {

    private val compiled: List<Rule> = patterns
        .map(String::trim)
        .filter { it.isNotEmpty() && !it.startsWith("#") }
        .map { raw ->
            val dirOnly = raw.endsWith("/")
            val body = raw.removeSuffix("/")
            Rule(
                regex = Regex(globToRegex(body), RegexOption.IGNORE_CASE),
                dirOnly = dirOnly,
                pathScoped = body.contains('/'),
            )
        }

    fun isIgnored(relativePath: String, isDirectory: Boolean): Boolean =
        compiled.any { rule ->
            if (rule.dirOnly && !isDirectory) false
            else rule.regex.matches(if (rule.pathScoped) relativePath else relativePath.substringAfterLast('/'))
        }

    private data class Rule(val regex: Regex, val dirOnly: Boolean, val pathScoped: Boolean)

    private fun globToRegex(glob: String): String = buildString {
        append('^')
        glob.forEach { c ->
            when (c) {
                '*' -> append(".*")
                '.', '(', ')', '+', '|', '^', '$', '@', '%', '[', ']', '{', '}' -> append('\\').append(c)
                else -> append(c)
            }
        }
        append('$')
    }
}