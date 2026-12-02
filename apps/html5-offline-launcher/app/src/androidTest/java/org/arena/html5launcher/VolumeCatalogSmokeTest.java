package org.arena.html5launcher;

import static org.junit.Assert.*;

import android.Manifest;
import android.content.pm.PackageManager;
import android.os.SystemClock;
import android.view.View;
import android.view.ViewGroup;
import android.webkit.WebView;
import androidx.test.ext.junit.runners.AndroidJUnit4;
import androidx.test.rule.ActivityTestRule;
import org.json.JSONArray;
import org.json.JSONObject;
import org.json.JSONTokener;
import org.junit.Rule;
import org.junit.Test;
import org.junit.runner.RunWith;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.util.HashSet;
import java.util.Set;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicReference;

/** Volume 2 only: no owner data, microphone rule, private player or fixture keys. */
@RunWith(AndroidJUnit4.class)
public final class VolumeCatalogSmokeTest {
    @Rule public final ActivityTestRule<MainActivity> activityRule =
            new ActivityTestRule<>(MainActivity.class, false, false);

    @Test(timeout = 45000)
    public void independentPackageContainsOnlyOfflineVolumeTwo() throws Exception {
        MainActivity activity = activityRule.launchActivity(null);
        assertEquals("org.arena.html5launcher.volume2", activity.getPackageName());
        for (String permission : new String[] {Manifest.permission.INTERNET,
                Manifest.permission.RECORD_AUDIO, Manifest.permission.MODIFY_AUDIO_SETTINGS}) {
            assertEquals(PackageManager.PERMISSION_DENIED,
                    activity.getPackageManager().checkPermission(permission, activity.getPackageName()));
        }
        assertFalse(BuildConfig.NETWORK_ENABLED);
        JSONObject catalog;
        try (InputStream stream = activity.getAssets().open("launcher/catalog.json")) {
            java.io.ByteArrayOutputStream out = new java.io.ByteArrayOutputStream();
            byte[] buffer = new byte[4096]; int count;
            while ((count = stream.read(buffer)) != -1) out.write(buffer, 0, count);
            catalog = new JSONObject(new String(out.toByteArray(), StandardCharsets.UTF_8));
        }
        assertEquals("volume2", catalog.getString("profile"));
        assertFalse(catalog.getBoolean("networkEnabled"));
        assertEquals(2, catalog.getJSONObject("volume").getInt("number"));
        assertEquals(activity.getPackageName(), catalog.getJSONObject("volume").getString("applicationId"));
        JSONArray apps = catalog.getJSONArray("apps");
        assertEquals(68, apps.length());
        Set<String> slugs = new HashSet<>();
        for (int i = 0; i < apps.length(); i++) {
            String slug = apps.getJSONObject(i).getString("slug");
            assertTrue("duplicate volume member", slugs.add(slug));
            try (InputStream stream = activity.getAssets().open("apps/" + slug + "/index.html")) {
                assertTrue("packaged entrypoint must not be empty", stream.read() >= 0);
            }
        }
        assertTrue(slugs.contains("country-viewer"));
        assertTrue(slugs.contains("azusa-canyon"));
        assertFalse(slugs.contains("openpgp-workbench"));
        assertFalse(slugs.contains("headline-harry"));
        assertFalse(slugs.contains("anc-studio"));
    }

    @Test(timeout = 60000)
    public void volumeCatalogSearchAndPackagedMapEntrypointOpen() throws Exception {
        MainActivity activity = activityRule.launchActivity(null);
        WebView webView = findWebView(activity.getWindow().getDecorView());
        assertNotNull(webView);
        await(webView, "document.getElementById('app-count')?.textContent || ''", "68");
        assertTrue(evaluate(webView, "document.title").contains("Volume 2"));
        assertTrue(evaluate(webView, "document.getElementById('volume-note').textContent").contains("Saved data is not automatically shared"));
        evaluate(webView, "(() => { const input = document.getElementById('search'); input.value = 'country-viewer'; input.dispatchEvent(new Event('input')); return 'searched'; })()");
        assertEquals("1", evaluate(webView, "String(document.querySelectorAll('.app-card').length)"));
        evaluate(webView, "document.querySelector('.app-card').click(); 'opening'");
        await(webView, "document.readyState + '|' + location.href", "complete|https://app-country-viewer.invalid/index.html");
    }

    private static void await(WebView webView, String script, String expected) throws Exception {
        long deadline = SystemClock.uptimeMillis() + 20000;
        String value = "";
        while (SystemClock.uptimeMillis() < deadline) {
            value = evaluate(webView, script);
            if (value.equals(expected)) return;
            SystemClock.sleep(100);
        }
        assertEquals("packaged volume UI did not settle", expected, value);
    }

    private static String evaluate(WebView webView, String script) throws Exception {
        CountDownLatch done = new CountDownLatch(1);
        AtomicReference<String> result = new AtomicReference<>();
        webView.post(() -> webView.evaluateJavascript(script, value -> { result.set(value); done.countDown(); }));
        assertTrue("WebView callback timed out", done.await(10, TimeUnit.SECONDS));
        Object value = new JSONTokener(result.get() == null ? "null" : result.get()).nextValue();
        return value == null || value == JSONObject.NULL ? "" : String.valueOf(value);
    }

    private static WebView findWebView(View view) {
        if (view instanceof WebView) return (WebView) view;
        if (view instanceof ViewGroup) {
            ViewGroup group = (ViewGroup) view;
            for (int i = 0; i < group.getChildCount(); i++) {
                WebView found = findWebView(group.getChildAt(i));
                if (found != null) return found;
            }
        }
        return null;
    }
}
