package town.capsule.app.ui.screens.browser

import android.content.Intent
import android.net.Uri
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.text.selection.SelectionContainer
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.Refresh
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import town.capsule.app.di.AppContainer

@Composable
fun BrowserScreen(
    container: AppContainer,
    initialUrl: String,
    onOpenExternal: (String) -> Unit,
) {
    val vm: BrowserViewModel = viewModel(factory = BrowserViewModel.factory(container))
    val state by vm.state.collectAsStateWithLifecycle()
    val dialog by vm.dialog.collectAsStateWithLifecycle()
    val input by vm.input.collectAsStateWithLifecycle()
    val address by vm.address.collectAsStateWithLifecycle()
    val external by vm.externalTarget.collectAsStateWithLifecycle()

    var field by rememberSaveable { mutableStateOf(initialUrl) }
    LaunchedEffect(initialUrl) { vm.start(initialUrl) }
    LaunchedEffect(address) { if (address.isNotBlank()) field = address }

    LaunchedEffect(external) {
        external?.let { onOpenExternal(it); vm.onExternalHandled() }
    }

    Column(Modifier.fillMaxSize()) {
        AddressBar(
            value = field,
            onValueChange = { field = it },
            canGoBack = vm.canGoBack,
            onBack = { vm.back() },
            onReload = { vm.reload() },
            onGo = { vm.submitAddress(field) },
        )

        when (val s = state) {
            is BrowserState.Idle -> EmptyHint(Modifier.fillMaxSize())
            is BrowserState.Loading -> Box(Modifier.fillMaxSize(), Alignment.Center) { CircularProgressIndicator() }
            is BrowserState.Failed -> StatusCard(s.status, s.message, Modifier.fillMaxSize())
            is BrowserState.Binary -> BinaryCard(s.mime, s.bytes.size, Modifier.fillMaxSize())
            is BrowserState.Text -> {
                s.notice?.let { Notice(it) }
                GemtextRenderer(lines = s.lines, onLink = vm::onLink)
            }
        }
    }

    (dialog as? PinDialog.NewHost)?.let {
        NewHostDialog(it, onAccept = vm::acceptPin, onDismiss = vm::dismissPin)
    }
    (dialog as? PinDialog.Mismatch)?.let {
        MismatchDialog(it, onAccept = vm::acceptPin, onDismiss = vm::dismissPin)
    }
    input?.let {
        InputDialog(it, onSubmit = vm::submitInput, onDismiss = vm::dismissInput)
    }
}

@Composable
private fun AddressBar(
    value: String,
    onValueChange: (String) -> Unit,
    canGoBack: Boolean,
    onBack: () -> Unit,
    onReload: () -> Unit,
    onGo: () -> Unit,
) {
    Surface(color = MaterialTheme.colorScheme.background) {
        Row(
            Modifier.fillMaxWidth().padding(horizontal = 4.dp, vertical = 6.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            IconButton(onClick = onBack, enabled = canGoBack) {
                Icon(Icons.AutoMirrored.Filled.ArrowBack, contentDescription = "Back")
            }
            OutlinedTextField(
                value = value,
                onValueChange = onValueChange,
                modifier = Modifier.weight(1f),
                singleLine = true,
                textStyle = MaterialTheme.typography.bodyMedium,
                placeholder = { Text("gemini://capsule.town/", style = MaterialTheme.typography.bodyMedium) },
                keyboardOptions = KeyboardOptions(
                    keyboardType = KeyboardType.Uri,
                    imeAction = ImeAction.Go,
                ),
                keyboardActions = KeyboardActions(onGo = { onGo() }),
            )
            IconButton(onClick = onReload) {
                Icon(Icons.Default.Refresh, contentDescription = "Reload")
            }
        }
    }
}

@Composable
private fun EmptyHint(modifier: Modifier = Modifier) {
    Column(
        modifier.padding(24.dp),
        verticalArrangement = Arrangement.Center,
        horizontalAlignment = Alignment.CenterHorizontally,
    ) {
        Text("Type a gemini:// address to browse.", style = MaterialTheme.typography.bodyMedium)
        Spacer(Modifier.height(8.dp))
        Text("New to Geminispace? Start at gemini://capsule.town/", style = MaterialTheme.typography.labelSmall)
    }
}

@Composable
private fun StatusCard(status: Int, message: String, modifier: Modifier = Modifier) {
    Column(modifier.padding(24.dp), verticalArrangement = Arrangement.Center) {
        Text("Status $status", style = MaterialTheme.typography.headlineSmall)
        Spacer(Modifier.height(8.dp))
        SelectionContainer { Text(message, style = MaterialTheme.typography.bodyLarge) }
    }
}

@Composable
private fun BinaryCard(mime: String, size: Int, modifier: Modifier = Modifier) {
    Column(modifier.padding(24.dp), verticalArrangement = Arrangement.Center) {
        Text(mime, style = MaterialTheme.typography.headlineSmall)
        Spacer(Modifier.height(8.dp))
        Text("$size bytes — non-text response", style = MaterialTheme.typography.bodyMedium)
    }
}

@Composable
private fun Notice(text: String) {
    Surface(color = MaterialTheme.colorScheme.secondaryContainer) {
        Text(
            text,
            Modifier.fillMaxWidth().padding(horizontal = 16.dp, vertical = 8.dp),
            style = MaterialTheme.typography.labelSmall,
            maxLines = 2,
            overflow = TextOverflow.Ellipsis,
        )
    }
}