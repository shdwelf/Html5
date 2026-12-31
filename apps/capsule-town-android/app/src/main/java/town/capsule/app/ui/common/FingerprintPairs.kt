package town.capsule.app.ui.common

import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.unit.dp
import town.capsule.app.gemini.ComparisonVerdict
import town.capsule.app.gemini.PairState

private const val PER_ROW = 8

@Composable
fun FingerprintPairs(
    pairs: List<String>,
    states: List<PairState>,
    modifier: Modifier = Modifier,
) {
    Column(modifier, verticalArrangement = Arrangement.spacedBy(4.dp)) {
        states.chunked(PER_ROW).forEachIndexed { row, rowStates ->
            Row(horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                rowStates.forEachIndexed { col, state ->
                    val index = row * PER_ROW + col
                    Surface(color = state.containerColor(), shape = RoundedCornerShape(3.dp)) {
                        Text(
                            pairs.getOrElse(index) { "??" },
                            Modifier.padding(horizontal = 4.dp, vertical = 2.dp),
                            style = MaterialTheme.typography.labelSmall,
                            fontFamily = FontFamily.Monospace,
                        )
                    }
                }
            }
        }
    }
}

@Composable
fun VerdictBanner(verdict: ComparisonVerdict, mismatched: Int, firstMismatch: Int?) {
    val (text, color) = when (verdict) {
        ComparisonVerdict.MATCH -> "Match — all 32 pairs identical" to MaterialTheme.colorScheme.secondaryContainer
        ComparisonVerdict.DIFFER -> "$mismatched of 32 pairs differ (first at pair ${(firstMismatch ?: 0) + 1})" to MaterialTheme.colorScheme.errorContainer
        ComparisonVerdict.PARTIAL -> "Incomplete — fewer than 32 pairs supplied" to MaterialTheme.colorScheme.surfaceVariant
    }
    Surface(color = color, shape = RoundedCornerShape(4.dp)) {
        Text(text, Modifier.fillMaxWidth().padding(10.dp), style = MaterialTheme.typography.bodyMedium)
    }
}

@Composable
private fun PairState.containerColor() = when (this) {
    PairState.MATCH -> MaterialTheme.colorScheme.secondaryContainer
    PairState.MISMATCH -> MaterialTheme.colorScheme.errorContainer
    PairState.MISSING -> MaterialTheme.colorScheme.surfaceVariant
}