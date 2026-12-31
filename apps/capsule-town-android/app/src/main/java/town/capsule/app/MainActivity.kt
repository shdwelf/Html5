package town.capsule.app

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import town.capsule.app.ui.CapsuleTownNavHost
import town.capsule.app.ui.onboarding.TrustGate
import town.capsule.app.ui.theme.CapsuleTownTheme

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        val container = (application as CapsuleTownApp).container
        setContent {
            CapsuleTownTheme {
                var pendingLink by rememberSaveable { mutableStateOf(intent?.dataString) }
                TrustGate(
                    settings = container.settings,
                    pendingLink = pendingLink,
                    onProceed = { link ->
                        pendingLink = null
                        setContent { CapsuleTownTheme { CapsuleTownNavHost(container, link) } }
                    },
                )
            }
        }
    }
}
