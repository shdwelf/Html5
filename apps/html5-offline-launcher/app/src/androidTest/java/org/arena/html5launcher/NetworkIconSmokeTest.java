package org.arena.html5launcher;

import static org.junit.Assert.*;

import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.webkit.WebResourceResponse;
import androidx.test.ext.junit.runners.AndroidJUnit4;
import androidx.test.platform.app.InstrumentationRegistry;
import org.json.JSONArray;
import org.json.JSONObject;
import org.junit.Test;
import org.junit.runner.RunWith;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.util.HashMap;
import java.util.Iterator;
import java.util.Map;

/** Additional network APK acceptance, never a replacement for the original 21 cases. */
@RunWith(AndroidJUnit4.class)
public final class NetworkIconSmokeTest {
    @Test(timeout = 45000)
    public void everyAliasedIconServesOriginalPngAtItsOriginalAppOrigin() throws Exception {
        assertTrue(BuildConfig.NETWORK_ENABLED);
        Context context = InstrumentationRegistry.getInstrumentation().getTargetContext();
        JSONObject table;
        try (InputStream stream = context.getAssets().open("launcher/icon-aliases.json")) {
            table = new JSONObject(new String(read(stream), java.nio.charset.StandardCharsets.UTF_8));
        }
        JSONObject aliases = table.getJSONObject("aliases");
        assertTrue("the size optimization is actually packaged", aliases.length() > 0);
        JSONObject catalog;
        try (InputStream stream = context.getAssets().open("launcher/catalog.json")) {
            catalog = new JSONObject(new String(read(stream), java.nio.charset.StandardCharsets.UTF_8));
        }
        JSONArray apps = catalog.getJSONArray("apps");
        assertEquals(110, apps.length());
        Map<String, String> hosts = new HashMap<>();
        String sdrHost = null;
        for (int i = 0; i < apps.length(); i++) {
            JSONObject app = apps.getJSONObject(i);
            hosts.put("apps/" + app.getString("slug") + "/icon.png", app.getString("host"));
            if ("sdr-workbench".equals(app.getString("slug"))) sdrHost = app.getString("host");
        }
        assertEquals("app-sdr-workbench.invalid", sdrHost);
        OfflineAssetWebViewClient client = new OfflineAssetWebViewClient(context, true);
        WebResourceResponse sdrPage = client.shouldInterceptRequest(null, "https://" + sdrHost + "/index.html");
        assertNotNull("Signal Lab is actually staged at its own app origin", sdrPage);
        assertEquals(200, sdrPage.getStatusCode());
        assertEquals("text/html", sdrPage.getMimeType());
        try (InputStream stream = sdrPage.getData()) {
            assertTrue(new String(read(stream), java.nio.charset.StandardCharsets.UTF_8).contains("Signal Lab"));
        }
        Iterator<String> names = aliases.keys();
        boolean decoded = false;
        while (names.hasNext()) {
            String logical = names.next();
            assertTrue(hosts.containsKey(logical));
            byte[] expected;
            try (InputStream stored = context.getAssets().open(aliases.getString(logical))) { expected = read(stored); }
            WebResourceResponse response = client.shouldInterceptRequest(null, "https://" + hosts.get(logical) + "/icon.png");
            assertNotNull(response);
            assertEquals(200, response.getStatusCode());
            assertEquals("image/png", response.getMimeType());
            byte[] actual;
            try (InputStream stream = response.getData()) { actual = read(stream); }
            assertArrayEquals("original URL returns exact stored source bytes", expected, actual);
            if (!decoded) {
                Bitmap bitmap = BitmapFactory.decodeByteArray(actual, 0, actual.length);
                assertNotNull("actual PNG decodes on Android", bitmap);
                assertTrue(bitmap.getWidth() > 0 && bitmap.getHeight() > 0);
                bitmap.recycle(); decoded = true;
            }
        }
        assertTrue(decoded);
        assertEquals(400, client.shouldInterceptRequest(null, "https://app-keyspace.invalid/%2e%2e/icon.png").getStatusCode());
        assertEquals(451, client.shouldInterceptRequest(null, "https://not-an-app.invalid/icon.png").getStatusCode());
    }

    private static byte[] read(InputStream stream) throws Exception {
        ByteArrayOutputStream output = new ByteArrayOutputStream();
        byte[] buffer = new byte[4096]; int count;
        while ((count = stream.read(buffer)) != -1) {
            output.write(buffer, 0, count);
            assertTrue("bounded packaged icon/table/catalog", output.size() <= 512000);
        }
        return output.toByteArray();
    }
}
