package town.capsule.app.gemini

sealed interface GemtextLine {
    data class Text(val text: String) : GemtextLine
    data class Link(val target: String, val label: String?) : GemtextLine
    data class Heading(val level: Int, val text: String) : GemtextLine
    data class ListItem(val text: String) : GemtextLine
    data class Quote(val text: String) : GemtextLine
    data object PreStart : GemtextLine
    data class Preformatted(val text: String) : GemtextLine
    data object PreEnd : GemtextLine
    data object Blank : GemtextLine
}

object GemtextParser {
    fun parse(body: String): List<GemtextLine> {
        val lines = ArrayList<GemtextLine>()
        var inPre = false
        body.lineSequence().forEach { raw ->
            when {
                raw.startsWith("```") -> if (inPre) { lines += GemtextLine.PreEnd; inPre = false } else { lines += GemtextLine.PreStart; inPre = true }
                inPre -> lines += GemtextLine.Preformatted(raw)
                raw.isBlank() -> lines += GemtextLine.Blank
                raw.startsWith("=>") -> {
                    val rest = raw.removePrefix("=>").trim()
                    val target = rest.substringBefore(' ')
                    val label = rest.substringAfter(' ', "").ifBlank { null }
                    lines += GemtextLine.Link(target, label)
                }
                raw.startsWith("###") -> lines += GemtextLine.Heading(3, raw.removePrefix("###").trim())
                raw.startsWith("##") -> lines += GemtextLine.Heading(2, raw.removePrefix("##").trim())
                raw.startsWith("#") -> lines += GemtextLine.Heading(1, raw.removePrefix("#").trim())
                raw.startsWith("* ") -> lines += GemtextLine.ListItem(raw.removePrefix("* "))
                raw.startsWith(">") -> lines += GemtextLine.Quote(raw.removePrefix(">").trim())
                else -> lines += GemtextLine.Text(raw)
            }
        }
        return lines
    }
}