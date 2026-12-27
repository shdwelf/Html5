package org.html5.putty;

import java.io.IOException;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.net.Socket;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.concurrent.atomic.AtomicReference;
import java.util.concurrent.ArrayBlockingQueue;
import java.util.concurrent.ExecutionException;
import java.util.concurrent.FutureTask;
import java.util.concurrent.RejectedExecutionException;
import java.util.concurrent.ThreadPoolExecutor;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.TimeoutException;
import java.util.function.Consumer;

/** DNS timing and three payload-free TCP connection-latency samples. */
final class NetworkBench {
    static final int CONNECT_TIMEOUT_MS = 1500;
    static final int DNS_TIMEOUT_MS = 5000;
    static final int SAMPLE_COUNT = 3;
    private static final ThreadPoolExecutor DNS_WORKER = new ThreadPoolExecutor(1, 1, 0,
            TimeUnit.MILLISECONDS, new ArrayBlockingQueue<>(1), runnable -> {
                Thread thread = new Thread(runnable, "putty-dns-lookup");
                thread.setDaemon(true);
                return thread;
            }, new ThreadPoolExecutor.AbortPolicy());

    private NetworkBench() {}

    static InetAddress resolve(String host, AtomicBoolean cancelled) throws IOException, InterruptedException {
        String checkedHost = SessionConfig.validateHost(host);
        if (cancelled.get() || Thread.currentThread().isInterrupted()) throw new InterruptedException("Network test stopped");
        FutureTask<InetAddress> lookup = new FutureTask<>(() -> InetAddress.getAllByName(checkedHost)[0]);
        long deadline = System.nanoTime() + TimeUnit.MILLISECONDS.toNanos(DNS_TIMEOUT_MS);
        try { DNS_WORKER.execute(lookup); }
        catch (RejectedExecutionException busy) { throw new IOException("DNS lookup worker is busy", busy); }
        try {
            while (true) {
                if (cancelled.get() || Thread.currentThread().isInterrupted()) {
                    lookup.cancel(true);
                    DNS_WORKER.remove(lookup);
                    throw new InterruptedException("Network test stopped");
                }
                long remaining = deadline - System.nanoTime();
                if (remaining <= 0) {
                    lookup.cancel(true);
                    DNS_WORKER.remove(lookup);
                    throw new IOException("DNS lookup exceeded the five-second safety limit");
                }
                try {
                    return lookup.get(Math.min(remaining, TimeUnit.MILLISECONDS.toNanos(200)), TimeUnit.NANOSECONDS);
                } catch (TimeoutException waiting) {
                    // Recheck cancellation and the hard lookup deadline at short intervals.
                } catch (ExecutionException failed) {
                    Throwable cause = failed.getCause();
                    throw new IOException(cause == null ? "DNS lookup failed" : safeFailure(cause), cause);
                }
            }
        } catch (InterruptedException stopped) {
            lookup.cancel(true);
            DNS_WORKER.remove(lookup);
            throw stopped;
        }
    }

    static void run(String host, int port, AtomicBoolean cancelled,
                    AtomicReference<Socket> activeSocket, Consumer<String> progress)
            throws IOException, InterruptedException {
        long dnsStart = System.nanoTime();
        InetAddress destination = resolve(host, cancelled);
        long dnsMs = nanosToMillis(System.nanoTime() - dnsStart);
        checkCancelled(cancelled);
        progress.accept("Target: " + host + " → " + destination.getHostAddress() + ":" + port
                + "\nDNS resolution: " + dnsMs + " ms\nTCP connect samples (no application data):");

        List<Long> samples = new ArrayList<>();
        List<String> failures = new ArrayList<>();
        for (int i = 0; i < SAMPLE_COUNT; i++) {
            checkCancelled(cancelled);
            Socket socket = new Socket();
            activeSocket.set(socket);
            long started = System.nanoTime();
            try {
                socket.connect(new InetSocketAddress(destination, port), CONNECT_TIMEOUT_MS);
                long elapsed = nanosToMillis(System.nanoTime() - started);
                samples.add(elapsed);
                progress.accept("  " + (i + 1) + ": connected in " + elapsed + " ms");
            } catch (IOException failure) {
                if (cancelled.get() || Thread.currentThread().isInterrupted()) throw new InterruptedException("Network bench stopped");
                failures.add("  " + (i + 1) + ": " + safeFailure(failure));
                progress.accept(failures.get(failures.size() - 1));
            } finally {
                activeSocket.compareAndSet(socket, null);
                try { socket.close(); } catch (IOException ignored) {}
            }
        }
        checkCancelled(cancelled);
        if (samples.isEmpty()) throw new IOException("No TCP connection succeeded. " + String.join("; ", failures));
        List<Long> ordered = new ArrayList<>(samples);
        Collections.sort(ordered);
        long median = ordered.get(ordered.size() / 2);
        long jitter = ordered.get(ordered.size() - 1) - ordered.get(0);
        progress.accept("Summary: " + samples.size() + "/" + SAMPLE_COUNT + " TCP handshakes; median "
                + median + " ms; sample spread " + jitter + " ms.\nThis is latency only, not a bandwidth test.");
    }

    private static long nanosToMillis(long nanos) { return (nanos + 500_000L) / 1_000_000L; }
    private static void checkCancelled(AtomicBoolean cancelled) throws InterruptedException {
        if (cancelled.get() || Thread.currentThread().isInterrupted()) throw new InterruptedException("Network test stopped");
    }
    private static String safeFailure(Throwable failure) {
        String message = failure.getMessage();
        if (message == null || message.trim().isEmpty()) return failure.getClass().getSimpleName();
        return message.replace('\n', ' ').replace('\r', ' ');
    }
}
