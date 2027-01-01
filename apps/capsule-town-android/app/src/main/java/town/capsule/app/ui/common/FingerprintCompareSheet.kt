package town.capsule.app.ui.common

import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.text.selection.SelectionContainer
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalClipboardManager
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.unit.dp
import town.capsule.app.gemini.ComparisonVerdict
import town.capsule.app.gemini.FingerprintCompare

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun FingerprintCompareSheet(
    host: String,
    actualLabel: String,
    actual: String,
    initialExpected: String = "",
    onDismiss: () -> Unit,
    onUse: (String) -> Unit,
) {
    val sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true)
    var expected by rememberSaveable { mutableStateOf(initialExpected) }
    val parsed by remember(expected) { mutableStateOf(FingerprintCompare.parse(expected)) }
    val comparison by remember(parsed, actual) {
        mutableStateOf(parsed?.let { FingerprintCompare.compare(it, actual) })
    }
    val clipboard = LocalClipboardManager.current

    ModalBottomSheet(onDismissRequest = onDismiss, sheetState = sheetState) {
        Column(
            Modifier
                .fillMaxWidth()
                .verticalScroll(rememberScrollState())
                .padding(horizontal = 20.dp)
                .padding(bottom = 28.dp),
            verticalArrangement = Arrangement.spacedBy(14.dp),
        ) {
            Text("Compare fingerprint", style = MaterialTheme.typography.headlineSmall)
            Text(
                "Paste the fingerprint published by $host — on its capsule, in a mail, or in DNS. " +
                    "Every one of the 32 pairs has to match.",
                style = MaterialTheme.typography.bodyMedium,
            )

            OutlinedTextField(
                value = expected,
                onValueChange = { expected = it },
                modifier = Modifier.fillMaxWidth(),
                label = { Text("Published value") },
                placeholder = { Text("SHA256:AB:CD:…") },
                minLines = 2,
                maxLines = 5,
                isError = expected.isNotBlank() && parsed == null,
                supportingText = {
                    if (expected.isNotBlank() && parsed == null) {
                        Text("Expected 64 hex characters or a 32-byte base64 digest")
                    }
                },
                textStyle = MaterialTheme.typography.bodyMedium.copy(fontFamily = FontFamily.Monospace),
                trailingIcon = {
                    if (expected.isNotEmpty()) {
                        TextButton(onClick = { expected = "" }) { Text("Clear") }
                    }
                },
            )

            if (parsed != null && comparison != null) {
                VerdictBanner(comparison.verdict, comparison.mismatched, comparison.firstMismatch)
                FingerprintPairs(parsed.pairs, comparison.states)
            }

            HorizontalDivider()

            Text(actualLabel, style = MaterialTheme.typography.labelSmall)
            SelectionContainer {
                Text(actual, style = MaterialTheme.typography.bodyMedium, fontFamily = FontFamily.Monospace)
            }

            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                TextButton(onClick = {
                    clipboard.setText(AnnotatedString(actual))
                }) { Text("Copy $actualLabel") }

                if (comparison?.verdict == ComparisonVerdict.MATCH) {
                    Button(onClick = { onUse(parsed!!.canonical) }) { Text("Use published value") }
                }
            }
        }
    }
}