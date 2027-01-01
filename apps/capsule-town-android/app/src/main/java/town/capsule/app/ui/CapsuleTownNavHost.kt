package town.capsule.app.ui

import android.content.Intent
import android.net.Uri
import androidx.compose.runtime.Composable
import androidx.compose.ui.platform.LocalContext
import androidx.navigation.NavType
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable
import androidx.navigation.compose.rememberNavController
import androidx.navigation.navArgument
import town.capsule.app.di.AppContainer
import town.capsule.app.ui.nav.Routes
import town.capsule.app.ui.onboarding.TrustExplainerScreen
import town.capsule.app.ui.screens.CapsuleListScreen
import town.capsule.app.ui.screens.browser.BrowserScreen
import town.capsule.app.ui.screens.settings.SettingsScreen

@Composable
fun CapsuleTownNavHost(
    container: AppContainer,
    startUri: String? = null,
) {
    val navController = rememberNavController()
    val context = LocalContext.current
    val startDestination = if (!startUri.isNullOrBlank()) {
        Routes.browse(startUri)
    } else {
        Routes.LIST
    }

    NavHost(
        navController = navController,
        startDestination = startDestination,
    ) {
        composable(Routes.LIST) {
            CapsuleListScreen(
                container = container,
                onOpenBrowser = { url -> navController.navigate(Routes.browse(url)) },
                onOpenSettings = { navController.navigate(Routes.SETTINGS) },
            )
        }
        composable(
            "browse?url={url}",
            arguments = listOf(navArgument("url") { defaultValue = "gemini://capsule.town/"; type = NavType.StringType }),
        ) { entry ->
            BrowserScreen(
                container = container,
                initialUrl = entry.arguments?.getString("url") ?: "gemini://capsule.town/",
                onOpenExternal = { target ->
                    context.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(target)))
                },
            )
        }
        composable(Routes.SETTINGS) {
            SettingsScreen(
                container = container,
                onBack = { navController.popBackStack() },
            )
        }
        composable("trust-intro") { entry ->
            TrustExplainerScreen(
                settings = container.settings,
                firstRun = false,
                onDone = {
                    entry.savedStateHandle.getStateFlow("done", false)
                    navController.popBackStack()
                },
            )
        }
    }
}
