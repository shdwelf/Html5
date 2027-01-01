package town.capsule.app.ui.onboarding

import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import town.capsule.app.data.prefs.SettingsStore

/**
 * First-run gate. Holds any pending gemini:// deep link until the user has
 * made a trust decision, then hands it back so browsing resumes at that URL.
 */
@Composable
fun TrustGate(
    settings: SettingsStore,
    pendingLink: String?,
    onProceed: (String?) -> Unit,
) {
    val seen by settings.trustIntroSeen.collectAsStateWithLifecycle(initialValue = null)

    when (seen) {
        null -> Box(Modifier.fillMaxSize(), Alignment.Center) { CircularProgressIndicator() }
        false -> TrustExplainerScreen(
            settings = settings,
            firstRun = true,
            onDone = { onProceed(pendingLink) },
        )
        true -> LaunchedEffect(pendingLink) { onProceed(pendingLink) }
    }
}