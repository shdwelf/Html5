package town.capsule.app.ui.screens.browser

import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.text.selection.SelectionContainer
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.style.TextDecoration
import androidx.compose.ui.unit.dp
import androidx.compose.foundation.clickable
import town.capsule.app.gemini.GemtextLine

@Composable
fun GemtextRenderer(lines: List<GemtextLine>, onLink: (String) -> Unit) {
    SelectionContainer {
        Column(
            Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(horizontal = 16.dp, vertical = 12.dp),
            verticalArrangement = Arrangement.spacedBy(6.dp),
        ) {
            lines.forEach { line ->
                when (line) {
                    is GemtextLine.Text -> Text(line.text, style = MaterialTheme.typography.bodyLarge)
                    is GemtextLine.Heading -> Text(
                        line.text,
                        style = when (line.level) {
                            1 -> MaterialTheme.typography.headlineLarge
                            2 -> MaterialTheme.typography.headlineSmall
                            else -> MaterialTheme.typography.bodyLarge
                        },
                        modifier = Modifier.padding(top = 8.dp),
                    )
                    is GemtextLine.ListItem -> Row {
                        Text("• ", style = MaterialTheme.typography.bodyLarge)
                        Text(line.text, style = MaterialTheme.typography.bodyLarge)
                    }
                    is GemtextLine.Quote -> Row {
                        Surface(
                            Modifier.width(3.dp).heightIn(min = 18.dp),
                            color = MaterialTheme.colorScheme.secondary,
                        ) {}
                        Spacer(Modifier.width(10.dp))
                        Text(line.text, style = MaterialTheme.typography.bodyMedium)
                    }
                    is GemtextLine.Link -> Text(
                        line.label ?: line.target,
                        style = MaterialTheme.typography.bodyLarge,
                        textDecoration = TextDecoration.Underline,
                        color = MaterialTheme.colorScheme.primary,
                        modifier = Modifier.clickable { onLink(line.target) },
                    )
                    GemtextLine.PreStart, GemtextLine.PreEnd -> Unit
                    is GemtextLine.Preformatted -> Surface(
                        Modifier.fillMaxWidth(),
                        color = MaterialTheme.colorScheme.surfaceVariant,
                    ) {
                        Text(
                            line.text,
                            Modifier.horizontalScroll(rememberScrollState()).padding(10.dp),
                            style = MaterialTheme.typography.bodyMedium,
                            softWrap = false,
                        )
                    }
                    GemtextLine.Blank -> Spacer(Modifier.height(4.dp))
                }
            }
        }
    }
}