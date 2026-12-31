package town.capsule.app.gemini

import android.content.Context
import androidx.test.core.app.ApplicationProvider
import org.junit.Assert.*
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner

@RunWith(RobolectricTestRunner::class)
class PinStoreTest {

    private val context = ApplicationProvider.getApplicationContext<Context>()
    private val fpA = "AA".repeat(32).chunked(2).joinToString(":")
    private val fpB = "BB".repeat(32).chunked(2).joinToString(":")

    @Test fun `pin normalizes and persists across instances`() {
        PinStore(context).pin("Example.COM", fpA.lowercase().replace(":", ""))
        val reloaded = PinStore(context)
        assertEquals(fpA, reloaded.pinned("example.com"))
        assertEquals(1, reloaded.pins.value.size)
    }

    @Test fun `clear removes only the target host`() {
        val store = PinStore(context)
        store.pin("a.test", fpA); store.pin("b.test", fpB)
        assertTrue(store.clear("a.test"))
        assertNull(store.pinned("a.test"))
        assertNotNull(store.pinned("b.test"))
    }
}
