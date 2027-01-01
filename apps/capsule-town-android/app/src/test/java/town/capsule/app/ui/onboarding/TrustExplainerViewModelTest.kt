package town.capsule.app.ui.onboarding

import android.content.Context
import androidx.test.core.app.ApplicationProvider
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.test.*
import org.junit.After
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import town.capsule.app.data.prefs.SettingsStore

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [34])
class TrustExplainerViewModelTest {

    private val dispatcher = UnconfinedTestDispatcher()

    @Before fun setUp() = Dispatchers.setMain(dispatcher)
    @After fun tearDown() = Dispatchers.resetMain()

    private val context = ApplicationProvider.getApplicationContext<Context>()

    @Test fun `ask choice persists ask mode and seen flag`() = runTest(dispatcher) {
        val settings = SettingsStore(context)
        val vm = TrustExplainerViewModel(settings, firstRun = true)
        var done = false

        vm.choose(TrustChoice.ASK)
        vm.complete { done = true }

        assertTrue(done)
        assertTrue(settings.trustIntroSeen.first())
        assertTrue(settings.tofuMode.first())
    }

    @Test fun `silent choice turns the prompt off`() = runTest(dispatcher) {
        val settings = SettingsStore(context)
        val vm = TrustExplainerViewModel(settings, firstRun = true)
        var done = false

        vm.choose(TrustChoice.SILENT)
        vm.complete { done = true }

        assertTrue(done)
        assertTrue(settings.trustIntroSeen.first())
        assertTrue(!settings.tofuMode.first())
    }
}
