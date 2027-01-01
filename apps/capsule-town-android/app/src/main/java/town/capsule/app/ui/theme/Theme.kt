package town.capsule.app.ui.theme

import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable

private val Dark = darkColorScheme(
    background = TerminalInk,
    surface = TerminalInk,
    onBackground = PaperCream,
    onSurface = PaperCream,
    primary = ChipMint,
    onPrimary = SignalGreen,
    secondary = ChipBorder,
    outline = MutedSlate,
)

private val Light = lightColorScheme(
    background = PaperCream,
    surface = PaperCream,
    onBackground = ForestInk,
    onSurface = ForestInk,
    primary = SignalGreen,
    onPrimary = PaperCream,
    secondary = ChipBorder,
    outline = MutedSlate,
)

@Composable
fun CapsuleTownTheme(forceDark: Boolean = isSystemInDarkTheme(), content: @Composable () -> Unit) {
    MaterialTheme(colorScheme = if (forceDark) Dark else Light, typography = CapsuleTownType, content = content)
}