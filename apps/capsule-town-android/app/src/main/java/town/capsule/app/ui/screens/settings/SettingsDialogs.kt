package town.capsule.app.ui.screens.settings

import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.text.selection.SelectionContainer
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.unit.dp

@Composable
fun SettingsDialogs(
    dialog: SettingsDialog?,
    busy: Boolean,
    onDismiss: () -> Unit,
    onRemove: (String) -> Unit,
    onClearAll: () -> Unit,
    onRePin: (String) -> Unit,
    onConfirmRePin: (String, String) -> Unit,
    onImport: (String, Boolean) -> Unit,
    onCopyExport: (String) -> Unit,
) {
    when (dialog) {
        null -> Unit
        is SettingsDialog.Detail -> AlertDialog(
            onDismissRequest = onDismiss,
            title = { Text(dialog.record.host) },
            text = {
                Column(Modifier.verticalScroll(rememberScrollState())) {
                    Text("SHA-256", style = MaterialTheme.typography.labelSmall)
                    SelectionContainer {
                        Text(formatFingerprint(dialog.record.fingerprint), fontFamily = FontFamily.Monospace)
                    }
                }
            },
            confirmButton = { TextButton(onClick = { onRePin(dialog.record.host) }, enabled = !busy) { Text("Re-pin now") } },
            dismissButton = { TextButton(onClick = { onRemove(dialog.record.host) }) { Text("Remove pin") } },
        )

        is SettingsDialog.ConfirmRemove -> AlertDialog(
            onDismissRequest = onDismiss,
            title = { Text("Remove pin for ${dialog.host}?") },
            text = { Text("The next visit will prompt again and pin whatever certificate is presented.") },
            confirmButton = { TextButton(onClick = { onRemove(dialog.host) }) { Text("Remove") } },
            dismissButton = { TextButton(onClick = onDismiss) { Text("Cancel") } },
        )

        is SettingsDialog.RePin -> AlertDialog(
            onDismissRequest = onDismiss,
            title = { Text("Replace pin for ${dialog.host}?") },
            text = {
                Column(Modifier.verticalScroll(rememberScrollState())) {
                    Text("Pinned", style = MaterialTheme.typography.labelSmall)
                    Text(formatFingerprint(dialog.previous), fontFamily = FontFamily.Monospace)
                    Spacer(Modifier.height(12.dp))
                    Text("Presented now", style = MaterialTheme.typography.labelSmall)
                    Text(formatFingerprint(dialog.presented), fontFamily = FontFamily.Monospace)
                }
            },
            confirmButton = { TextButton(onClick = { onConfirmRePin(dialog.host, dialog.presented) }) { Text("Replace") } },
            dismissButton = { TextButton(onClick = onDismiss) { Text("Cancel") } },
        )

        SettingsDialog.ClearAll -> AlertDialog(
            onDismissRequest = onDismiss,
            title = { Text("Clear all pins?") },
            text = { Text("Every host will be treated as a first visit again.") },
            confirmButton = { TextButton(onClick = onClearAll) { Text("Clear all") } },
            dismissButton = { TextButton(onClick = onDismiss) { Text("Cancel") } },
        )

        is SettingsDialog.Export -> {
            val clipboard = androidx.compose.ui.platform.LocalClipboardManager.current
            AlertDialog(
                onDismissRequest = onDismiss,
                title = { Text("Export pins") },
                text = {
                    Column {
                        Text("JSON. Treat it as public data — fingerprints are not secret.", style = MaterialTheme.typography.labelSmall)
                        Spacer(Modifier.height(8.dp))
                        OutlinedTextField(
                            value = dialog.payload,
                            onValueChange = {},
                            readOnly = true,
                            modifier = Modifier.fillMaxWidth().heightIn(max = 240.dp),
                            textStyle = MaterialTheme.typography.labelSmall.copy(fontFamily = FontFamily.Monospace),
                        )
                    }
                },
                confirmButton = {
                    TextButton(onClick = {
                        clipboard.setText(androidx.compose.ui.text.AnnotatedString(dialog.payload))
                        onCopyExport(dialog.payload)
                    }) { Text("Copy") }
                },
                dismissButton = { TextButton(onClick = onDismiss) { Text("Close") } },
            )
        }

        SettingsDialog.Import -> {
            var text by rememberSaveable { mutableStateOf("") }
            var replace by rememberSaveable { mutableStateOf(false) }
            AlertDialog(
                onDismissRequest = onDismiss,
                title = { Text("Import pins") },
                text = {
                    Column {
                        OutlinedTextField(
                            value = text,
                            onValueChange = { text = it },
                            modifier = Modifier.fillMaxWidth().heightIn(min = 120.dp, max = 240.dp),
                            placeholder = { Text("Paste exported JSON") },
                            textStyle = MaterialTheme.typography.labelSmall.copy(fontFamily = FontFamily.Monospace),
                        )
                        Row(verticalAlignment = androidx.compose.ui.Alignment.CenterVertically) {
                            Checkbox(checked = replace, onCheckedChange = { replace = it })
                            Text("Replace differing fingerprints", style = MaterialTheme.typography.labelSmall)
                        }
                    }
                },
                confirmButton = { TextButton(onClick = { onImport(text, replace) }, enabled = text.isNotBlank()) { Text("Import") } },
                dismissButton = { TextButton(onClick = onDismiss) { Text("Cancel") } },
            )
        }
    }
}