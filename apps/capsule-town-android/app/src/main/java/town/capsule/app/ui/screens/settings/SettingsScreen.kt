package town.capsule.app.ui.screens.settings

import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.filled.ContentCopy
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalClipboardManager
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import town.capsule.app.di.AppContainer
import java.text.DateFormat
import java.util.Date

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun SettingsScreen(container: AppContainer, onBack: () -> Unit) {
    val vm: SettingsViewModel = viewModel(factory = SettingsViewModel.factory(container))
    val state by vm.state.collectAsStateWithLifecycle()
    val dialog by vm.dialog.collectAsStateWithLifecycle()
    val message by vm.message.collectAsStateWithLifecycle()

    val clipboard = LocalClipboardManager.current
    val snackbar = remember { SnackbarHostState() }
    LaunchedEffect(message) {
        message?.let { snackbar.showSnackbar(it); vm.consumeMessage() }
    }

    var apiField by rememberSaveable { mutableStateOf("") }
    LaunchedEffect(state.apiUrl) { if (state.apiUrl.isNotBlank()) apiField = state.apiUrl }

    Scaffold(
        snackbarHost = { SnackbarHost(snackbar) },
        topBar = {
            TopAppBar(
                title = { Text("Settings") },
                navigationIcon = {
                    IconButton(onClick = onBack) {
                        Icon(Icons.AutoMirrored.Filled.ArrowBack, contentDescription = "Back")
                    }
                },
            )
        },
    ) { padding ->
        LazyColumn(
            Modifier.fillMaxSize().padding(padding),
            contentPadding = PaddingValues(16.dp),
            verticalArrangement = Arrangement.spacedBy(16.dp),
        ) {
            item { SectionTitle("API") }
            item {
                OutlinedTextField(
                    value = apiField,
                    onValueChange = { apiField = it },
                    label = { Text("Base URL") },
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth(),
                )
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    TextButton(onClick = { vm.saveApiUrl(apiField) }) { Text("Save") }
                    TextButton(onClick = vm::resetApiUrl) { Text("Reset to default") }
                }
            }

            item { SectionTitle("Gemini trust") }
            item {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Column(Modifier.weight(1f)) {
                        Text("Ask before trusting new hosts")
                        Text(
                            "Off: first-visit certificates are pinned silently. Mismatches still stop the page.",
                            style = MaterialTheme.typography.labelSmall,
                        )
                    }
                    Switch(checked = state.tofu, onCheckedChange = vm::setTofu)
                }
            }

            item {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Text("Pinned hosts (${state.pins.size})", Modifier.weight(1f))
                    TextButton(onClick = vm::openExport) { Text("Export") }
                    TextButton(onClick = vm::openImport) { Text("Import") }
                    TextButton(onClick = vm::openClearAll, enabled = state.pins.isNotEmpty()) { Text("Clear") }
                }
            }

            if (state.pins.isEmpty()) {
                item { Text("No hosts pinned yet.", style = MaterialTheme.typography.bodyMedium) }
            } else {
                items(state.pins, key = { it.host }) { record ->
                    PinRow(record = record, onClick = { vm.openDetail(record) })
                }
            }

            item { SectionTitle("Access tokens") }
            if (state.capsuleNames.isEmpty()) {
                item { Text("No capsules on this device.", style = MaterialTheme.typography.bodyMedium) }
            } else {
                items(state.capsuleNames, key = { it }) { name ->
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Text(name, Modifier.weight(1f), fontFamily = FontFamily.Monospace)
                        IconButton(onClick = { vm.revealToken(name) }) {
                            Icon(Icons.Default.ContentCopy, contentDescription = "Reveal token")
                        }
                    }
                }
                item {
                    TextButton(onClick = {
                        clipboard.setText(AnnotatedString(vm.exportTokens()))
                        // Snackbar is driven by the message flow; set one for feedback.
                    }) { Text("Copy as ~/.capsules.yaml") }
                }
            }
        }
    }

    SettingsDialogs(
        dialog = dialog,
        busy = state.busy,
        onDismiss = vm::dismissDialog,
        onRemove = vm::removePin,
        onClearAll = vm::clearAllPins,
        onRePin = vm::rePin,
        onConfirmRePin = vm::confirmRePin,
        onImport = vm::importPins,
        onCopyExport = { payload ->
            clipboard.setText(AnnotatedString(payload))
            vm.dismissDialog()
        },
    )
}

@Composable
private fun SectionTitle(text: String) {
    Text(text, style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.primary)
}

@Composable
private fun PinRow(record: town.capsule.app.gemini.PinRecord, onClick: () -> Unit) {
    Surface(onClick = onClick, color = MaterialTheme.colorScheme.surfaceVariant) {
        Column(Modifier.fillMaxWidth().padding(12.dp)) {
            Text(record.host, style = MaterialTheme.typography.bodyLarge)
            Text(
                shortFingerprint(record.fingerprint),
                style = MaterialTheme.typography.labelSmall,
                fontFamily = FontFamily.Monospace,
            )
            Text(
                "Pinned ${DateFormat.getDateInstance().format(Date(record.pinnedAt))}",
                style = MaterialTheme.typography.labelSmall,
            )
        }
    }
}

internal fun shortFingerprint(fingerprint: String): String =
    fingerprint.split(':').take(6).joinToString(":") + " …"

internal fun formatFingerprint(fingerprint: String): String =
    fingerprint.split(':').chunked(8).joinToString("\n") { it.joinToString(":") }