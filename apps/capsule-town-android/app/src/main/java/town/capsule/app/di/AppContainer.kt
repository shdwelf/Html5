package town.capsule.app.di

import android.content.Context
import androidx.work.WorkManager
import town.capsule.app.archive.CapsuleArchiver
import town.capsule.app.data.api.ApiFactory
import town.capsule.app.data.api.CapsuleApi
import town.capsule.app.data.auth.TokenStore
import town.capsule.app.data.prefs.SettingsStore
import town.capsule.app.gemini.GeminiClient
import town.capsule.app.gemini.TrustOnFirstUse

/**
 * Hand-rolled DI. One instance lives on the Application.
 * Swap for Hilt once the surface stabilises; the constructor signature is the seam.
 */
class AppContainer(private val context: Context) {

    val settings: SettingsStore by lazy { SettingsStore(context) }

    val tokens: TokenStore by lazy { TokenStore(context) }

    val trust: TrustOnFirstUse by lazy { TrustOnFirstUse(context) }

    val api: CapsuleApi by lazy { ApiFactory.create(settings, tokens) }

    val archiver: CapsuleArchiver by lazy { CapsuleArchiver(context, settings) }

    val gemini: GeminiClient by lazy { GeminiClient(trust) }

    val workManager: WorkManager get() = WorkManager.getInstance(context)

    fun scheduleMaintenance() {
        // TODO: periodic token-health check + feed cache prune
    }
}