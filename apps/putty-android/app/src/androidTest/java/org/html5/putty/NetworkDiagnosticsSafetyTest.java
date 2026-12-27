package org.html5.putty;

import androidx.test.ext.junit.runners.AndroidJUnit4;
import java.util.concurrent.atomic.AtomicBoolean;
import org.junit.Test;
import org.junit.runner.RunWith;
import static org.junit.Assert.*;

@RunWith(AndroidJUnit4.class)
public final class NetworkDiagnosticsSafetyTest {
    @Test public void routeProbeRejectsInvalidInputsBeforeOpeningASocket() {
        String[] invalidTtl = RouteProbe.probe(new byte[4], 0, 0, 900);
        assertEquals("error", invalidTtl[0]);
        assertEquals("Probe parameters outside safe limits", invalidTtl[2]);

        String[] invalidAddress = RouteProbe.probe(new byte[5], 0, 1, 900);
        assertEquals("error", invalidAddress[0]);
        assertEquals("Destination must be a resolved IPv4 or IPv6 address", invalidAddress[2]);

        String[] invalidTimeout = RouteProbe.probe(new byte[16], 0, 1, 1501);
        assertEquals("error", invalidTimeout[0]);
    }

    @Test public void diagnosticsRejectUrlsAndShellSyntaxWithoutStartingDns() {
        for (String untrusted : new String[] {"https://example.org", "-option", "example.org;id", "user@example.org"}) {
            try {
                NetworkBench.resolve(untrusted, new AtomicBoolean());
                fail("Accepted non-host input: " + untrusted);
            } catch (IllegalArgumentException expected) {
                assertNotNull(expected.getMessage());
            } catch (Exception unexpected) {
                fail("Validation should finish before DNS: " + unexpected.getClass().getSimpleName());
            }
        }
    }
}
