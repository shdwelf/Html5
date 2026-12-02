package org.arena.html5launcher;

import java.util.Collections;
import java.util.HashMap;
import java.util.Map;
import java.util.Set;

/** Internal storage aliases only. No redirects, shared origins or storage access. */
final class PackagedIconAliases {
    private final Map<String, String> aliases;

    PackagedIconAliases(Map<String, String> input, Set<String> appRoots) {
        for (Map.Entry<String, String> entry : input.entrySet()) {
            String from = entry.getKey(), to = entry.getValue();
            if (!isIcon(from, appRoots) || !isIcon(to, appRoots) || from.equals(to) || input.containsKey(to)) {
                throw new IllegalArgumentException("Invalid packaged icon alias");
            }
        }
        aliases = Collections.unmodifiableMap(new HashMap<>(input));
    }

    private static boolean isIcon(String path, Set<String> appRoots) {
        return path != null && path.matches("apps/[A-Za-z0-9][A-Za-z0-9._-]*/icon[.]png") &&
                appRoots.contains(path.substring(0, path.length() - "/icon.png".length()));
    }

    String resolve(String logicalPath) {
        String stored = aliases.get(logicalPath);
        return stored == null ? logicalPath : stored;
    }
}
