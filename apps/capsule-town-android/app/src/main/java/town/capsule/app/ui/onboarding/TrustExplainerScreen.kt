package town.capsule.app.ui.onboarding

import androidx.activity.compose.BackHandler
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.selection.selectable
import androidx.compose.foundation.selection.selectableGroup
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.selection.SelectionContainer
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.style.TextDecoration
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import town.capsule.app.data.prefs.SettingsStore

private const val EXAMPLE_FINGERPRINT =
    "8F:2A:C4:91:0D:76:B3:1E\n55:EA:9C:30:71:D8:44:BB\n2C:60:9F:17:A8:3D:E5:02\n4B:7D:C1:88:63:AE:09:F0"

@Composable
fun TrustExplainerScreen(
    settings: SettingsStore,
    firstRun: Boolean,
    onDone: () -> Unit,
) {
    val vm: TrustExplainerViewModel = viewModel(factory = TrustExplainerViewModel.factory(settings, firstRun))
    val choice by vm.choice.collectAsStateWithLifecycle()
    val saving by vm.saving.collectAsStateWithLifecycle()

    // On first run this screen is a gate; back would land on nothing.
    BackHandler(enabled = firstRun) {}

    Scaffold(
        bottomBar = {
            Surface(tonalElevation = 3.dp) {
                Column(Modifier.fillMaxWidth().padding(16.dp)) {
                    Button(
                        onClick = { vm.complete(onDone) },
                        enabled = !saving,
                        modifier = Modifier.fillMaxWidth(),
                    ) {
                        Text(if (firstRun) "Start browsing" else "Save")
                    }
                    if (firstRun) {
                        Spacer(Modifier.height(8.dp))
                        Text(
                            "You can change this and review every pin in Settings.",
                            style = MaterialTheme.typography.labelSmall,
                        )
                    }
                }
            }
        },
    ) { padding ->
        Column(
            Modifier
                .fillMaxSize()
                .padding(padding)
                .verticalScroll(rememberScrollState())
                .padding(horizontal = 20.dp, vertical = 24.dp),
            verticalArrangement = Arrangement.spacedBy(20.dp),
        ) {
            Text(
                "How this app decides to trust a host",
                style = MaterialTheme.typography.headlineLarge,
                modifier = Modifier.semantics { heading() },
            )

            Section("Gemini has no certificate authorities") {
                Text(
                    "Every capsule serves its own self-signed certificate. There is no CA to " +
                        "vouch for it, so a warning-free padlock means less here than on the web. " +
                        "Trust has to come from you, or from memory.",
                    style = MaterialTheme.typography.bodyLarge,
                )
            }

            Section("Certificates have a fingerprint") {
                Text(
                    "The certificate reduces to a SHA-256 fingerprint: 32 byte pairs. Two " +
                        "certificates are the same only if all 32 pairs match.",
                    style = MaterialTheme.typography.bodyLarge,
                )
                FingerprintSample()
            }

            Section("First visit pins, later visits check") {
                Text(
                    "The first time you reach a host, the app records its fingerprint. On every " +
                        "later visit the certificate must match. A changed fingerprint stops the " +
                        "page and shows you both values, so you can compare them with the operator " +
                        "before accepting.",
                    style = MaterialTheme.typography.bodyLarge,
                )
                Text(
                    "The weakness is the name: trust on first use. If the very first visit is " +
                        "already intercepted, the wrong certificate gets pinned.",
                    style = MaterialTheme.typography.bodyMedium,
                )
            }

            Column(Modifier.selectableGroup()) {
                ChoiceCard(
                    selected = choice == TrustChoice.ASK,
                    title = "Ask me before trusting a new host",
                    body = "Recommended. You see the fingerprint on first contact and decide. " +
                        "Same-host mismatches always stop, whichever option you pick.",
                    onSelect = { vm.choose(TrustChoice.ASK) },
                )
                Spacer(Modifier.height(10.dp))
                ChoiceCard(
                    selected = choice == TrustChoice.SILENT,
                    title = "Pin new hosts silently",
                    body = "Fewer interruptions. The first certificate for a host is accepted " +
                        "without a prompt, and a mismatch still stops the page.",
                    onSelect = { vm.choose(TrustChoice.SILENT) },
                )
            }

            Text(
                "capsule.town issues its own certificates, so a prompt is normal, not a fault.",
                style = MaterialTheme.typography.labelSmall,
            )
        }
    }
}

@Composable
private fun Section(title: String, body: @Composable ColumnScope.() -> Unit) {
    Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
        Text(title, style = MaterialTheme.typography.headlineSmall, modifier = Modifier.semantics { heading() })
        body()
    }
}

@Composable
private fun FingerprintSample() {
    SelectionContainer {
        Column(
            Modifier
                .fillMaxWidth()
                .background(MaterialTheme.colorScheme.surfaceVariant, RoundedCornerShape(4.dp))
                .padding(14.dp),
            verticalArrangement = Arrangement.spacedBy(2.dp),
        ) {
            EXAMPLE_FINGERPRINT.lines().forEach { line ->
                Text(line, fontFamily = FontFamily.Monospace, style = MaterialTheme.typography.bodyMedium)
            }
            Spacer(Modifier.height(8.dp))
            Text(
                "SHA-256 · 32 pairs · compare every one",
                style = MaterialTheme.typography.labelSmall,
                textDecoration = TextDecoration.None,
            )
        }
    }
}

@Composable
private fun ChoiceCard(
    selected: Boolean,
    title: String,
    body: String,
    onSelect: () -> Unit,
) {
    Surface(
        color = if (selected) MaterialTheme.colorScheme.secondaryContainer else MaterialTheme.colorScheme.surfaceVariant,
        shape = RoundedCornerShape(6.dp),
        modifier = Modifier
            .fillMaxWidth()
            .selectable(selected = selected, role = Role.RadioButton, onClick = onSelect),
    ) {
        Row(Modifier.padding(14.dp), verticalAlignment = Alignment.Top) {
            RadioButton(selected = selected, onClick = null)
            Spacer(Modifier.width(12.dp))
            Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
                Text(title, style = MaterialTheme.typography.bodyLarge)
                Text(body, style = MaterialTheme.typography.bodyMedium)
            }
        }
    }
}