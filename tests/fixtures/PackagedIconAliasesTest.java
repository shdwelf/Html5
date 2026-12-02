package org.arena.html5launcher;

import java.util.HashMap;
import java.util.Map;
import java.util.Set;

/** Plain JVM execution of the actual class used by Android's request handler. */
public final class PackagedIconAliasesTest {
    public static void main(String[] args) {
        Set<String> roots = Set.of("apps/alpha", "apps/beta", "apps/gamma");
        Map<String, String> input = new HashMap<>();
        input.put("apps/beta/icon.png", "apps/alpha/icon.png");
        PackagedIconAliases resolver = new PackagedIconAliases(input, roots);
        input.clear(); // The request policy must not change via a mutable input map.
        equal("apps/alpha/icon.png", resolver.resolve("apps/beta/icon.png"));
        for (String path : new String[] {"apps/beta/index.html", "apps/beta/vendor/icon.png", "launcher/catalog.json", "apps/gamma/icon.png"}) {
            equal(path, resolver.resolve(path));
        }
        for (String bad : new String[] {"apps/beta/index.html", "apps/unreviewed/icon.png", "apps/beta/../alpha/icon.png",
                "apps/beta//icon.png", "apps/beta/icon.png?x", "apps/beta/icon.png/", "https://example.org/icon.png", "launcher/icon.png"}) {
            refuse(Map.of(bad, "apps/alpha/icon.png"), roots);
            refuse(Map.of("apps/beta/icon.png", bad), roots);
        }
        refuse(Map.of("apps/beta/icon.png", "apps/beta/icon.png"), roots);
        refuse(Map.of("apps/beta/icon.png", "apps/alpha/icon.png", "apps/alpha/icon.png", "apps/gamma/icon.png"), roots);
        refuse(Map.of("apps/beta/icon.png", "apps/alpha/icon.png", "apps/alpha/icon.png", "apps/beta/icon.png"), roots);
        equal("apps/beta/icon.png", new PackagedIconAliases(Map.of(), roots).resolve("apps/beta/icon.png"));
        System.out.println("All icon resolver controls passed");
    }

    private static void equal(String expected, String actual) {
        if (!expected.equals(actual)) throw new AssertionError("Unexpected packaged icon path");
    }
    private static void refuse(Map<String, String> input, Set<String> roots) {
        try { new PackagedIconAliases(input, roots); }
        catch (IllegalArgumentException expected) { return; }
        throw new AssertionError("Unsafe icon alias accepted");
    }
}
