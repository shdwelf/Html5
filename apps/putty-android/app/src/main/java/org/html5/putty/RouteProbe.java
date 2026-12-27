package org.html5.putty;

/** One bounded UDP/ICMP-error-queue hop. Does not open a raw socket or require root. */
final class RouteProbe {
    static { System.loadLibrary("routeprobe"); }
    private RouteProbe() {}

    /** Returns status, numeric router address (possibly empty), and RTT milliseconds. */
    static native String[] probe(byte[] destination, int ipv6ScopeId, int ttl, int timeoutMillis);
}
