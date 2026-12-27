/* Bounded UDP traceroute using Linux's unprivileged IP error queue.
 * No raw sockets, shell commands, packet capture, or root requirement. */
#define _GNU_SOURCE
#include <jni.h>
#include <arpa/inet.h>
#include <errno.h>
#include <linux/errqueue.h>
#include <netinet/in.h>
#include <netinet/ip_icmp.h>
#include <netinet/icmp6.h>
#include <poll.h>
#include <stdint.h>
#include <stdio.h>
#include <string.h>
#include <sys/socket.h>
#include <time.h>
#include <unistd.h>

#ifndef IP_RECVERR
#define IP_RECVERR 11
#endif
#ifndef IPV6_RECVERR
#define IPV6_RECVERR 25
#endif

#define MAX_TTL 32
#define MAX_TIMEOUT_MS 1500
#define PROBE_BYTES 1

static jstring text(JNIEnv *env, const char *value) {
    return (*env)->NewStringUTF(env, value ? value : "");
}

static jobjectArray result(JNIEnv *env, const char *status, const char *address, const char *detail) {
    jclass string_class = (*env)->FindClass(env, "java/lang/String");
    if (!string_class) return NULL;
    jobjectArray output = (*env)->NewObjectArray(env, 3, string_class, NULL);
    if (!output) return NULL;
    jstring fields[3] = {text(env, status), text(env, address), text(env, detail)};
    for (jsize i = 0; i < 3; i++) {
        if (!fields[i]) return NULL;
        (*env)->SetObjectArrayElement(env, output, i, fields[i]);
        (*env)->DeleteLocalRef(env, fields[i]);
    }
    return output;
}

static int elapsed_ms(const struct timespec *start, const struct timespec *end) {
    int64_t ns = ((int64_t)end->tv_sec - start->tv_sec) * 1000000000LL
            + (int64_t)end->tv_nsec - start->tv_nsec;
    if (ns < 0) return 0;
    return (int)((ns + 500000LL) / 1000000LL);
}

static const char *address_text(int family, const struct sockaddr *address,
                                char *output, size_t output_size) {
    const void *source = NULL;
    if (family == AF_INET && address->sa_family == AF_INET)
        source = &((const struct sockaddr_in *)address)->sin_addr;
    else if (family == AF_INET6 && address->sa_family == AF_INET6)
        source = &((const struct sockaddr_in6 *)address)->sin6_addr;
    if (!source || !inet_ntop(family, source, output, (socklen_t)output_size)) return "";
    return output;
}

JNIEXPORT jobjectArray JNICALL
Java_org_html5_putty_RouteProbe_probe(JNIEnv *env, jclass type, jbyteArray destination,
                                      jint scope_id, jint ttl, jint timeout_ms) {
    (void)type;
    if (!destination || (ttl < 1 || ttl > MAX_TTL)
            || (timeout_ms < 50 || timeout_ms > MAX_TIMEOUT_MS)
            || scope_id < 0) {
        return result(env, "error", "", "Probe parameters outside safe limits");
    }
    jsize length = (*env)->GetArrayLength(env, destination);
    if (length != 4 && length != 16) return result(env, "error", "", "Destination must be a resolved IPv4 or IPv6 address");
    const int family = length == 4 ? AF_INET : AF_INET6;
    jbyte *bytes = (*env)->GetByteArrayElements(env, destination, NULL);
    if (!bytes) return NULL;

    int descriptor = socket(family, SOCK_DGRAM | SOCK_CLOEXEC, IPPROTO_UDP);
    if (descriptor < 0) {
        (*env)->ReleaseByteArrayElements(env, destination, bytes, JNI_ABORT);
        return result(env, "error", "", "UDP probe socket could not be opened");
    }
    int enabled = 1;
    int configured = 0;
    if (family == AF_INET) {
        configured = setsockopt(descriptor, IPPROTO_IP, IP_RECVERR, &enabled, sizeof(enabled))
                || setsockopt(descriptor, IPPROTO_IP, IP_TTL, &ttl, sizeof(ttl));
    } else {
        configured = setsockopt(descriptor, IPPROTO_IPV6, IPV6_RECVERR, &enabled, sizeof(enabled))
                || setsockopt(descriptor, IPPROTO_IPV6, IPV6_UNICAST_HOPS, &ttl, sizeof(ttl));
    }
    if (configured) {
        close(descriptor);
        (*env)->ReleaseByteArrayElements(env, destination, bytes, JNI_ABORT);
        return result(env, "error", "", "This Android network does not support UDP traceroute error queues");
    }

    struct sockaddr_storage target_storage;
    memset(&target_storage, 0, sizeof(target_storage));
    socklen_t target_length;
    uint16_t port = (uint16_t)(33434 + ((ttl - 1) % 28000));
    if (family == AF_INET) {
        struct sockaddr_in *target = (struct sockaddr_in *)&target_storage;
        target->sin_family = AF_INET;
        target->sin_port = htons(port);
        memcpy(&target->sin_addr, bytes, 4);
        target_length = sizeof(*target);
    } else {
        struct sockaddr_in6 *target = (struct sockaddr_in6 *)&target_storage;
        target->sin6_family = AF_INET6;
        target->sin6_port = htons(port);
        target->sin6_scope_id = (uint32_t)scope_id;
        memcpy(&target->sin6_addr, bytes, 16);
        target_length = sizeof(*target);
    }
    (*env)->ReleaseByteArrayElements(env, destination, bytes, JNI_ABORT);

    const unsigned char probe[PROBE_BYTES] = {0};
    struct timespec started, finished;
    if (clock_gettime(CLOCK_MONOTONIC, &started) != 0
            || sendto(descriptor, probe, sizeof(probe), 0,
                      (const struct sockaddr *)&target_storage, target_length) < 0) {
        close(descriptor);
        return result(env, "error", "", "UDP probe could not be sent");
    }
    struct pollfd watch = {.fd = descriptor, .events = POLLERR};
    int ready;
    do { ready = poll(&watch, 1, timeout_ms); } while (ready < 0 && errno == EINTR);
    if (ready == 0) {
        close(descriptor);
        return result(env, "timeout", "", "");
    }
    if (ready < 0 || !(watch.revents & (POLLERR | POLLIN))) {
        close(descriptor);
        return result(env, "error", "", "No ICMP error response was available");
    }

    unsigned char payload[32];
    unsigned char control[CMSG_SPACE(sizeof(struct sock_extended_err) + sizeof(struct sockaddr_in6))];
    struct sockaddr_storage original;
    memset(&original, 0, sizeof(original));
    struct iovec vector = {.iov_base = payload, .iov_len = sizeof(payload)};
    struct msghdr message;
    memset(&message, 0, sizeof(message));
    message.msg_name = &original;
    message.msg_namelen = sizeof(original);
    message.msg_iov = &vector;
    message.msg_iovlen = 1;
    message.msg_control = control;
    message.msg_controllen = sizeof(control);
    ssize_t received;
    do { received = recvmsg(descriptor, &message, MSG_ERRQUEUE | MSG_DONTWAIT); }
    while (received < 0 && errno == EINTR);
    close(descriptor);
    if (received < 0) return result(env, "error", "", "ICMP response could not be read from the error queue");
    if (message.msg_flags & MSG_CTRUNC) return result(env, "error", "", "ICMP response details were truncated");

    struct sock_extended_err *extended = NULL;
    for (struct cmsghdr *header = CMSG_FIRSTHDR(&message); header;
            header = CMSG_NXTHDR(&message, header)) {
        if ((family == AF_INET && header->cmsg_level == IPPROTO_IP && header->cmsg_type == IP_RECVERR)
                || (family == AF_INET6 && header->cmsg_level == IPPROTO_IPV6 && header->cmsg_type == IPV6_RECVERR)) {
            if (header->cmsg_len >= CMSG_LEN(sizeof(struct sock_extended_err) + sizeof(struct sockaddr))) {
                extended = (struct sock_extended_err *)CMSG_DATA(header);
                break;
            }
        }
    }
    if (!extended) return result(env, "error", "", "Response did not contain a usable ICMP error");

    struct sockaddr *router = SO_EE_OFFENDER(extended);
    char numeric[INET6_ADDRSTRLEN] = "";
    const char *router_text = address_text(family, router, numeric, sizeof(numeric));
    if (!router_text[0]) router_text = address_text(family, (const struct sockaddr *)&original, numeric, sizeof(numeric));
    if (clock_gettime(CLOCK_MONOTONIC, &finished) != 0) finished = started;
    char duration[24];
    (void)snprintf(duration, sizeof(duration), "%d", elapsed_ms(&started, &finished));

    const char *status = "unreachable";
    if (family == AF_INET && extended->ee_origin == SO_EE_ORIGIN_ICMP) {
        if (extended->ee_type == ICMP_TIME_EXCEEDED) status = "hop";
        else if (extended->ee_type == ICMP_DEST_UNREACH && extended->ee_code == ICMP_PORT_UNREACH) status = "reached";
    } else if (family == AF_INET6 && extended->ee_origin == SO_EE_ORIGIN_ICMP6) {
        if (extended->ee_type == ICMP6_TIME_EXCEEDED) status = "hop";
        else if (extended->ee_type == ICMP6_DST_UNREACH && extended->ee_code == ICMP6_DST_UNREACH_NOPORT) status = "reached";
    }
    return result(env, status, router_text, duration);
}
