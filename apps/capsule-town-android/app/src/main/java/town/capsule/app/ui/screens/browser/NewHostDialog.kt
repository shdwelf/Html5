package town.capsule.app.ui.screens.browser

import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.text.selection.SelectionContainer
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.*
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.unit.dp

private fun formatFingerprint(fp: String): String =
    fp.split(':').chunked(8).joinToString("\n") { it.joinToString(":") }

@Composable
fun NewHostDialog(dialog: PinDialog.NewHost, onAccept: () -> Unit, onDismiss: () -> Unit) {
    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text("First visit to ${dialog.host}") },
        text = {
            Column(Modifier.verticalScroll(rememberScrollState())) {
                Text(
                    "No certificate is pinned for this host yet. Compare the fingerprint " +
                        "with one published by the operator before trusting it.",
                    style = MaterialTheme.typography.bodyMedium,
                )
                Spacer(Modifier.height(12.dp))
                Text("SHA-256", style = MaterialTheme.typography.labelSmall)
                SelectionContainer {
                    Text(formatFingerprint(dialog.fingerprint), style = MaterialTheme.typography.bodyMedium)
                }
            }
        },
        confirmButton = { TextButton(onClick = onAccept) { Text("Trust and continue") } },
        dismissButton = { TextButton(onClick = onDismiss) { Text("Cancel") } },
    )
}

@Composable
fun MismatchDialog(dialog: PinDialog.Mismatch, onAccept: () -> Unit, onDismiss: () -> Unit) {
    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text("Certificate changed") },
        text = {
            Column(Modifier.verticalScroll(rememberScrollState())) {
                Text(
                    "The certificate presented by ${dialog.host} does not match the pinned one. " +
                        "This is expected after a key rotation and suspicious otherwise.",
                    style = MaterialTheme.typography.bodyMedium,
                )
                Spacer(Modifier.height(12.dp))
                Text("Pinned", style = MaterialTheme.typography.labelSmall)
                SelectionContainer {
                    Text(formatFingerprint(dialog.pinned), style = MaterialTheme.typography.bodyMedium)
                }
                Spacer(Modifier.height(12.dp))
                Text("Presented", style = MaterialTheme.typography.labelSmall)
                SelectionContainer {
                    Text(formatFingerprint(dialog.presented), style = MaterialTheme.typography.bodyMedium)
                }
            }
        },
        confirmButton = { TextButton(onClick = onAccept) { Text("Update pin") } },
        dismissButton = { TextButton(onClick = onDismiss) { Text("Cancel") } },
    )
}

@Composable
fun InputDialog(prompt: InputPrompt, onSubmit: (String) -> Unit, onDismiss: () -> Unit) {
    var value by androidx.compose.runtime.rememberSaveable { androidx.compose.runtime.mutableStateOf("") }
    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text(prompt.prompt.ifBlank { "Input" }) },
        text = {
            OutlinedTextField(
                value = value,
                onValueChange = { value = it },
                singleLine = true,
                visualTransformation = if (prompt.sensitive) PasswordVisualTransformation()
                else androidx.compose.ui.text.input.VisualTransformation.None,
                modifier = Modifier.fillMaxWidth(),
            )
        },
        confirmButton = { TextButton(onClick = { onSubmit(value) }) { Text("Send") } },
        dismissButton = { TextButton(onClick = onDismiss) { Text("Cancel") } },
    )
}