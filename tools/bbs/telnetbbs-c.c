/*
 * telnetbbs-c.c - bounded single-process C reimplementation of the local
 * telnetbbs.py demonstration node. This is a POSIX host prototype, NOT yet a
 * ColdFire/uClinux binary. See docs/retrobox-xport-pro-comparison-and-bbs-port-plan-2026-11-17.md.
 *
 * Build on a host with libcrypt:
 *   cc -std=c99 -Wall -Wextra -Werror -O2 tools/bbs/telnetbbs-c.c -lcrypt -o telnetbbs-c
 *
 * Intentionally one caller at a time; no fork, threads, plugins, or external
 * data parser. The on-disk format is versioned and is not Python JSON compatible.
 */
#define _POSIX_C_SOURCE 200809L

#include <arpa/inet.h>
#include <crypt.h>
#include <errno.h>
#include <fcntl.h>
#include <netinet/in.h>
#include <signal.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <sys/socket.h>
#include <sys/stat.h>
#include <sys/time.h>
#include <sys/types.h>
#include <time.h>
#include <unistd.h>

#define MAX_USERS 64
#define MAX_MESSAGES 256
#define MAX_HANDLE 24
#define MAX_HASH 127
#define MAX_SUBJECT 64
#define MAX_BODY 240
#define INPUT_CAP 256
#define STORE_PATH_CAP 512
#define STORE_LINE_CAP 512
#define LISTEN_BACKLOG 1
#define IDLE_TIMEOUT_SECONDS 300
#define HASH_ROUNDS 10000

#define IAC 255
#define DONT 254
#define DO 253
#define WONT 252
#define WILL 251
#define SB 250
#define SE 240
#define OPT_ECHO 1
#define OPT_SGA 3
#define OPT_NAWS 31
#define OPT_TTYPE 24

#define ESC "\033["
#define RESET ESC "0m"
#define BOLD ESC "1m"
#define RED ESC "31m"
#define GREEN ESC "32m"
#define YELLOW ESC "33m"
#define BLUE ESC "34m"
#define CYAN ESC "36m"
#define WHITE ESC "37m"

struct User {
    char handle[MAX_HANDLE + 1];
    char hash[MAX_HASH + 1];
    unsigned long calls;
};

struct Message {
    char from[MAX_HANDLE + 1];
    char subject[MAX_SUBJECT + 1];
    char body[MAX_BODY + 1];
    long created;
};

struct Store {
    char dir[STORE_PATH_CAP];
    char file[STORE_PATH_CAP + 16];
    unsigned long total_calls;
    size_t user_count;
    size_t message_count;
    struct User users[MAX_USERS];
    struct Message messages[MAX_MESSAGES];
};

struct Session {
    int fd;
    int telnet_state;
    int telnet_command;
    int skip_lf;
    int alive;
    char handle[MAX_HANDLE + 1];
    struct Store *store;
};

enum { TELNET_DATA, TELNET_IAC, TELNET_OPTION, TELNET_SUBNEG, TELNET_SUBNEG_IAC };

static int send_all(int fd, const void *data, size_t length) {
    const unsigned char *p = (const unsigned char *)data;
    while (length) {
        ssize_t n = send(fd, p, length, 0);
        if (n < 0) {
            if (errno == EINTR) continue;
            return -1;
        }
        if (n == 0) return -1;
        p += (size_t)n;
        length -= (size_t)n;
    }
    return 0;
}

static int send_text(struct Session *s, const char *text) {
    if (!s->alive) return -1;
    if (send_all(s->fd, text, strlen(text)) < 0) {
        s->alive = 0;
        return -1;
    }
    return 0;
}

static int send_format(struct Session *s, const char *format, const char *value) {
    char buf[512];
    int n = snprintf(buf, sizeof(buf), format, value);
    if (n < 0 || (size_t)n >= sizeof(buf)) return -1;
    return send_text(s, buf);
}

static int send_iac(struct Session *s, int command, int option) {
    unsigned char bytes[3];
    bytes[0] = IAC;
    bytes[1] = (unsigned char)command;
    bytes[2] = (unsigned char)option;
    if (send_all(s->fd, bytes, sizeof(bytes)) < 0) {
        s->alive = 0;
        return -1;
    }
    return 0;
}

static void handle_telnet_option(struct Session *s, int command, int option) {
    if (command == DO) {
        if (option == OPT_ECHO || option == OPT_SGA) send_iac(s, WILL, option);
        else send_iac(s, WONT, option);
    } else if (command == DONT) {
        send_iac(s, WONT, option);
    } else if (command == WILL) {
        if (option == OPT_NAWS || option == OPT_TTYPE) send_iac(s, DO, option);
        else send_iac(s, DONT, option);
    } else if (command == WONT) {
        send_iac(s, DONT, option);
    }
}

/* Return one data byte, transparently consuming Telnet control sequences. */
static int read_data_byte(struct Session *s, unsigned char *out) {
    for (;;) {
        unsigned char b;
        ssize_t n = recv(s->fd, &b, 1, 0);
        if (n < 0) {
            if (errno == EINTR) continue;
            s->alive = 0;
            return 0;
        }
        if (n == 0) {
            s->alive = 0;
            return 0;
        }
        switch (s->telnet_state) {
        case TELNET_DATA:
            if (b == IAC) s->telnet_state = TELNET_IAC;
            else { *out = b; return 1; }
            break;
        case TELNET_IAC:
            if (b == IAC) {
                s->telnet_state = TELNET_DATA;
                *out = IAC;
                return 1;
            }
            if (b == DO || b == DONT || b == WILL || b == WONT) {
                s->telnet_command = b;
                s->telnet_state = TELNET_OPTION;
            } else if (b == SB) s->telnet_state = TELNET_SUBNEG;
            else s->telnet_state = TELNET_DATA;
            break;
        case TELNET_OPTION:
            handle_telnet_option(s, s->telnet_command, b);
            s->telnet_state = TELNET_DATA;
            break;
        case TELNET_SUBNEG:
            if (b == IAC) s->telnet_state = TELNET_SUBNEG_IAC;
            break;
        case TELNET_SUBNEG_IAC:
            if (b == SE) s->telnet_state = TELNET_DATA;
            else if (b != IAC) s->telnet_state = TELNET_SUBNEG;
            else s->telnet_state = TELNET_SUBNEG;
            break;
        default:
            s->telnet_state = TELNET_DATA;
            break;
        }
    }
}

/* 1=line read, 0=disconnect, -1=overlong/control-C. */
static int read_line(struct Session *s, const char *prompt, int echo,
                     char *out, size_t capacity) {
    size_t used = 0;
    int overflow = 0;
    if (send_text(s, prompt) < 0) return 0;
    while (s->alive) {
        unsigned char ch;
        if (!read_data_byte(s, &ch)) return 0;
        if (s->skip_lf) {
            s->skip_lf = 0;
            if (ch == '\n') continue;
        }
        if (ch == '\r' || ch == '\n') {
            if (ch == '\r') s->skip_lf = 1;
            send_text(s, "\r\n");
            out[used] = '\0';
            return overflow ? -1 : 1;
        }
        if (ch == 3) {
            s->alive = 0;
            return 0;
        }
        if (ch == 8 || ch == 127) {
            if (!overflow && used) {
                used--;
                if (echo) send_text(s, "\b \b");
            }
            continue;
        }
        if (ch < 32 || ch > 126) {
            overflow = 1;
            continue;
        }
        if (used + 1 >= capacity) {
            overflow = 1;
            continue;
        }
        if (!overflow) {
            out[used++] = (char)ch;
            if (echo) {
                char echo_buf[2] = { (char)ch, '\0' };
                send_text(s, echo_buf);
            } else send_text(s, "*");
        }
    }
    return 0;
}

static int valid_handle(const char *value) {
    size_t n = strlen(value);
    if (n < 2 || n > MAX_HANDLE) return 0;
    for (size_t i = 0; i < n; i++) {
        unsigned char c = (unsigned char)value[i];
        if (!((c >= 'a' && c <= 'z') || (c >= 'A' && c <= 'Z') ||
              (c >= '0' && c <= '9') || c == '_' || c == '-')) return 0;
    }
    return 1;
}

static int valid_field(const char *value, size_t max_length, int allow_empty) {
    size_t n = strlen(value);
    if ((!allow_empty && n == 0) || n > max_length) return 0;
    for (size_t i = 0; i < n; i++) {
        unsigned char c = (unsigned char)value[i];
        if (c < 32 || c > 126 || c == '\t') return 0;
    }
    return 1;
}

static int same_handle(const char *a, const char *b) {
    while (*a && *b) {
        char ca = *a++, cb = *b++;
        if (ca >= 'A' && ca <= 'Z') ca = (char)(ca - 'A' + 'a');
        if (cb >= 'A' && cb <= 'Z') cb = (char)(cb - 'A' + 'a');
        if (ca != cb) return 0;
    }
    return *a == '\0' && *b == '\0';
}

static struct User *find_user(struct Store *store, const char *handle) {
    for (size_t i = 0; i < store->user_count; i++)
        if (same_handle(store->users[i].handle, handle)) return &store->users[i];
    return NULL;
}

static int secure_equal(const char *a, const char *b) {
    size_t na = strlen(a), nb = strlen(b);
    unsigned char diff = (unsigned char)(na ^ nb);
    size_t n = na > nb ? na : nb;
    for (size_t i = 0; i < n; i++) {
        unsigned char ca = i < na ? (unsigned char)a[i] : 0;
        unsigned char cb = i < nb ? (unsigned char)b[i] : 0;
        diff |= (unsigned char)(ca ^ cb);
    }
    return diff == 0;
}

static void wipe_secret(char *value, size_t capacity) {
    volatile char *p = value;
    while (capacity--) *p++ = '\0';
}

static int random_salt(char *out, size_t capacity) {
    static const char alphabet[] = "./0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz";
    unsigned char bytes[22];
    int fd = open("/dev/urandom", O_RDONLY);
    size_t got = 0;
    if (fd < 0) return -1;
    while (got < sizeof(bytes)) {
        ssize_t n = read(fd, bytes + got, sizeof(bytes) - got);
        if (n < 0 && errno == EINTR) continue;
        if (n <= 0) { close(fd); return -1; }
        got += (size_t)n;
    }
    close(fd);
    if (capacity < sizeof(bytes) + 1) return -1;
    for (size_t i = 0; i < sizeof(bytes); i++) out[i] = alphabet[bytes[i] & 63];
    out[sizeof(bytes)] = '\0';
    return 0;
}

static int hash_password(const char *password, char *out, size_t capacity) {
    char salt[23];
    char setting[64];
    char *result;
    if (random_salt(salt, sizeof(salt)) < 0) return -1;
    if (snprintf(setting, sizeof(setting), "$5$rounds=%d$%s$", HASH_ROUNDS, salt) >= (int)sizeof(setting)) return -1;
    result = crypt(password, setting);
    if (!result || strncmp(result, "$5$", 3) != 0 || strlen(result) >= capacity) return -1;
    strcpy(out, result);
    return 0;
}

static int valid_hash(const char *hash) {
    size_t n = strlen(hash);
    return n >= 50 && n <= MAX_HASH && strncmp(hash, "$5$", 3) == 0;
}

static int parse_ulong(const char *text, unsigned long *out) {
    char *end;
    unsigned long n;
    if (!text || !*text || *text == '-') return -1;
    errno = 0;
    n = strtoul(text, &end, 10);
    if (errno || *end) return -1;
    *out = n;
    return 0;
}

static int parse_long(const char *text, long *out) {
    char *end;
    long n;
    if (!text || !*text) return -1;
    errno = 0;
    n = strtol(text, &end, 10);
    if (errno || *end) return -1;
    *out = n;
    return 0;
}

static int split_tabs(char *line, char **fields, size_t maximum) {
    size_t count = 0;
    char *p = line;
    if (!*p) return 0;
    while (count < maximum) {
        fields[count++] = p;
        p = strchr(p, '\t');
        if (!p) return (int)count;
        *p++ = '\0';
    }
    return strchr(p, '\t') ? -1 : (int)maximum + 1;
}

static int load_store(struct Store *store) {
    FILE *fp = fopen(store->file, "r");
    char line[STORE_LINE_CAP];
    int first = 1;
    int saw_calls = 0;
    if (!fp) {
        if (errno != ENOENT) return -1;
        return 0;
    }
    while (fgets(line, sizeof(line), fp)) {
        size_t n = strlen(line);
        char *fields[6];
        int count;
        if (n == 0 || line[n - 1] != '\n') {
            if (!feof(fp)) { fclose(fp); return -1; }
        } else line[--n] = '\0';
        if (n && line[n - 1] == '\r') line[n - 1] = '\0';
        if (first) {
            first = 0;
            if (strcmp(line, "KIRK-BBS-C1") != 0) { fclose(fp); return -1; }
            continue;
        }
        if (!line[0]) { fclose(fp); return -1; }
        count = split_tabs(line, fields, 6);
        if (count < 0) { fclose(fp); return -1; }
        if (strcmp(fields[0], "C") == 0 && count == 2) {
            if (saw_calls || parse_ulong(fields[1], &store->total_calls) < 0) { fclose(fp); return -1; }
            saw_calls = 1;
        } else if (strcmp(fields[0], "U") == 0 && count == 4) {
            struct User *u;
            if (store->user_count >= MAX_USERS || !valid_handle(fields[1]) ||
                !valid_hash(fields[2]) || parse_ulong(fields[3], &store->users[store->user_count].calls) < 0 ||
                find_user(store, fields[1])) { fclose(fp); return -1; }
            u = &store->users[store->user_count++];
            strcpy(u->handle, fields[1]);
            strcpy(u->hash, fields[2]);
        } else if (strcmp(fields[0], "M") == 0 && count == 5) {
            struct Message *m;
            if (store->message_count >= MAX_MESSAGES || !valid_handle(fields[1]) ||
                !valid_field(fields[2], MAX_SUBJECT, 0) || !valid_field(fields[3], MAX_BODY, 0) ||
                parse_long(fields[4], &store->messages[store->message_count].created) < 0) {
                fclose(fp); return -1;
            }
            m = &store->messages[store->message_count++];
            strcpy(m->from, fields[1]);
            strcpy(m->subject, fields[2]);
            strcpy(m->body, fields[3]);
        } else { fclose(fp); return -1; }
    }
    if (ferror(fp) || first || !saw_calls) { fclose(fp); return -1; }
    return fclose(fp) == 0 ? 0 : -1;
}

static int save_store(const struct Store *store) {
    char temp[STORE_PATH_CAP + 24];
    int fd;
    FILE *fp;
    int failed = 0;
    if (snprintf(temp, sizeof(temp), "%s.tmp", store->file) >= (int)sizeof(temp)) return -1;
    fd = open(temp, O_WRONLY | O_CREAT | O_TRUNC, 0600);
    if (fd < 0) return -1;
    fp = fdopen(fd, "w");
    if (!fp) { close(fd); unlink(temp); return -1; }
    if (fprintf(fp, "KIRK-BBS-C1\nC\t%lu\n", store->total_calls) < 0) failed = 1;
    for (size_t i = 0; !failed && i < store->user_count; i++)
        if (fprintf(fp, "U\t%s\t%s\t%lu\n", store->users[i].handle,
                    store->users[i].hash, store->users[i].calls) < 0) failed = 1;
    for (size_t i = 0; !failed && i < store->message_count; i++)
        if (fprintf(fp, "M\t%s\t%s\t%s\t%ld\n", store->messages[i].from,
                    store->messages[i].subject, store->messages[i].body,
                    store->messages[i].created) < 0) failed = 1;
    if (fflush(fp) != 0 || fsync(fd) != 0) failed = 1;
    if (fclose(fp) != 0) failed = 1;
    if (!failed && rename(temp, store->file) != 0) failed = 1;
    if (failed) { unlink(temp); return -1; }
    return 0;
}

static int ensure_directory(const char *path) {
    char copy[STORE_PATH_CAP];
    struct stat st;
    size_t length = strlen(path);
    if (!length || length >= sizeof(copy)) return -1;
    strcpy(copy, path);
    for (char *p = copy + (copy[0] == '/' ? 1 : 0); *p; p++) {
        if (*p == '/') {
            *p = '\0';
            if (*copy && mkdir(copy, 0700) < 0 && errno != EEXIST) return -1;
            *p = '/';
        }
    }
    if (mkdir(copy, 0700) < 0 && errno != EEXIST) return -1;
    if (stat(copy, &st) < 0 || !S_ISDIR(st.st_mode)) return -1;
    return 0;
}

static int init_store(struct Store *store, const char *path) {
    memset(store, 0, sizeof(*store));
    if (strlen(path) >= sizeof(store->dir)) return -1;
    strcpy(store->dir, path);
    if (snprintf(store->file, sizeof(store->file), "%s/state.tsv", path) >= (int)sizeof(store->file)) return -1;
    if (ensure_directory(path) < 0) return -1;
    if (load_store(store) < 0) return -1;
    if (access(store->file, F_OK) < 0) return save_store(store);
    return 0;
}

static int login(struct Session *s) {
    char handle[INPUT_CAP], password[INPUT_CAP], hash[MAX_HASH + 1];
    for (int attempt = 0; attempt < 3 && s->alive; attempt++) {
        struct User *user;
        int is_new = 0;
        if (read_line(s, GREEN "Handle:" RESET " ", 1, handle, sizeof(handle)) != 1) return 0;
        if (!valid_handle(handle)) {
            send_text(s, RED "Handle must be 2-24 letters, digits, _ or -." RESET "\r\n");
            continue;
        }
        if (read_line(s, GREEN "Password:" RESET " ", 0, password, sizeof(password)) != 1) {
            wipe_secret(password, sizeof(password));
            return 0;
        }
        if (!*password) {
            wipe_secret(password, sizeof(password));
            send_text(s, RED "Password may not be blank." RESET "\r\n");
            continue;
        }
        user = find_user(s->store, handle);
        if (user) {
            char *candidate = crypt(password, user->hash);
            int matches = candidate && secure_equal(candidate, user->hash);
            wipe_secret(password, sizeof(password));
            if (!matches) {
                send_text(s, RED "Denied." RESET "\r\n");
                continue;
            }
            strcpy(s->handle, user->handle);
            user->calls++;
        } else {
            if (s->store->user_count >= MAX_USERS) {
                wipe_secret(password, sizeof(password));
                send_text(s, RED "Account limit reached." RESET "\r\n");
                return 0;
            }
            if (hash_password(password, hash, sizeof(hash)) < 0) {
                wipe_secret(password, sizeof(password));
                wipe_secret(hash, sizeof(hash));
                send_text(s, RED "Password hashing unavailable; account not created." RESET "\r\n");
                return 0;
            }
            wipe_secret(password, sizeof(password));
            user = &s->store->users[s->store->user_count++];
            strcpy(user->handle, handle);
            strcpy(user->hash, hash);
            user->calls = 1;
            wipe_secret(hash, sizeof(hash));
            strcpy(s->handle, handle);
            is_new = 1;
            send_format(s, CYAN "New account created. Welcome, %s." RESET "\r\n", s->handle);
        }
        s->store->total_calls++;
        if (save_store(s->store) < 0) {
            if (is_new) s->store->user_count--;
            else user->calls--;
            s->store->total_calls--;
            send_text(s, RED "Could not save BBS state; disconnecting." RESET "\r\n");
            return 0;
        }
        return 1;
    }
    return 0;
}

static void rule(struct Session *s) {
    send_text(s, BLUE "---------------------------------------------------------------------" RESET "\r\n");
}

static void show_messages(struct Session *s) {
    char subject[MAX_SUBJECT + 1], body[MAX_BODY + 1];
    struct Store *store = s->store;
    send_text(s, "\r\n" BOLD "Message base" RESET "\r\n");
    rule(s);
    for (size_t i = 0; i < store->message_count; i++) {
        char row[256];
        snprintf(row, sizeof(row), " %3lu %-20s %s\r\n", (unsigned long)(i + 1),
                 store->messages[i].from, store->messages[i].subject);
        send_text(s, row);
    }
    if (!store->message_count) send_text(s, " (empty)\r\n");
    if (store->message_count >= MAX_MESSAGES) {
        send_text(s, "\r\nMessage area is full.\r\n");
        return;
    }
    if (read_line(s, "\r\n" GREEN "Post a subject (blank to skip):" RESET " ", 1,
                  subject, sizeof(subject)) != 1 || !subject[0]) return;
    if (!valid_field(subject, MAX_SUBJECT, 0)) {
        send_text(s, RED "Subject is too long or contains invalid characters." RESET "\r\n");
        return;
    }
    send_text(s, WHITE "Enter the message on one line; blank line cancels." RESET "\r\n");
    if (read_line(s, "", 1, body, sizeof(body)) != 1 || !body[0]) return;
    if (!valid_field(body, MAX_BODY, 0)) {
        send_text(s, RED "Message is too long or contains invalid characters." RESET "\r\n");
        return;
    }
    {
        struct Message *m = &store->messages[store->message_count++];
        strcpy(m->from, s->handle);
        strcpy(m->subject, subject);
        strcpy(m->body, body);
        m->created = (long)time(NULL);
    }
    if (save_store(store) < 0) {
        store->message_count--;
        send_text(s, RED "Could not save message." RESET "\r\n");
    } else send_text(s, CYAN "Posted." RESET "\r\n");
}

static void show_users(struct Session *s) {
    char row[160];
    snprintf(row, sizeof(row), "\r\n" BOLD "User list" RESET " - %lu account(s)\r\n",
             (unsigned long)s->store->user_count);
    send_text(s, row);
    rule(s);
    for (size_t i = 0; i < s->store->user_count; i++) {
        snprintf(row, sizeof(row), " %-24s %lu call(s)\r\n", s->store->users[i].handle,
                 s->store->users[i].calls);
        send_text(s, row);
    }
}

static void show_files(struct Session *s) {
    send_text(s, "\r\n" BOLD "File area" RESET " - 2 file(s)\r\n");
    rule(s);
    send_text(s, " NAME                 BYTES    CRC-32      DESCRIPTION\r\n");
    send_text(s, " FILE_ID.DIZ            450    CC586221    FIRST NAME ALMANAC v1.02 descriptor\r\n");
    send_text(s, " SYSOP.DOC             1970    A56D5EB7    Sysop and distribution notice\r\n");
    send_text(s, "\r\n Transfers are not implemented in this node.\r\n");
}

static void show_system(struct Session *s, time_t started) {
    char row[256];
    long uptime = (long)(time(NULL) - started);
    snprintf(row, sizeof(row), "\r\n" BOLD "System information" RESET "\r\n"); send_text(s, row);
    rule(s);
    snprintf(row, sizeof(row), " BBS            Kirkpatrick Bros BBS (telnetbbs-c)\r\n"); send_text(s, row);
    snprintf(row, sizeof(row), " Sysop          Sysop\r\n Total calls    %lu\r\n Uptime         %ldh %02ldm %02lds\r\n",
             s->store->total_calls, uptime / 3600, (uptime % 3600) / 60, uptime % 60);
    send_text(s, row);
    send_text(s, " Transport      raw TCP or Telnet\r\n Encoding       ASCII-compatible CP437 subset / ANSI\r\n");
}

static void main_menu(struct Session *s, time_t started) {
    char choice[INPUT_CAP];
    while (s->alive) {
        send_format(s, "\r\n" BOLD CYAN "[K] " RESET WHITE "Kirkpatrick Bros BBS" CYAN "   " BOLD "%s" RESET "   node 1 of 1\r\n", s->handle);
        rule(s);
        send_text(s, "  " YELLOW "M" RESET "essage base       " YELLOW "F" RESET "ile list\r\n");
        send_text(s, "  " YELLOW "U" RESET "ser list           " YELLOW "S" RESET "ystem info\r\n");
        send_text(s, "  " YELLOW "W" RESET "ho's online        " YELLOW "G" RESET "oodbye\r\n\r\n");
        if (read_line(s, GREEN "Choice:" RESET " ", 1, choice, sizeof(choice)) != 1) return;
        switch (choice[0] >= 'a' && choice[0] <= 'z' ? choice[0] - 'a' + 'A' : choice[0]) {
        case 'M': show_messages(s); break;
        case 'F': show_files(s); break;
        case 'U': show_users(s); break;
        case 'S': show_system(s, started); break;
        case 'W': send_format(s, WHITE "  1 caller: %s (you)" RESET "\r\n", s->handle); break;
        case 'G': send_text(s, "\r\n" YELLOW "NO CARRIER" RESET "\r\n\r\n"); s->alive = 0; break;
        default: break;
        }
    }
}

static void session(int fd, struct Store *store, time_t started) {
    struct Session s;
    struct timeval timeout;
    memset(&s, 0, sizeof(s));
    s.fd = fd;
    s.alive = 1;
    s.store = store;
    timeout.tv_sec = IDLE_TIMEOUT_SECONDS;
    timeout.tv_usec = 0;
    (void)setsockopt(fd, SOL_SOCKET, SO_RCVTIMEO, &timeout, sizeof(timeout));
    send_text(&s, CYAN BOLD
        "  +--------------------------------------------------------------+\r\n"
        "  |        K I R K P A T R I C K   B R O S   B B S               |\r\n"
        "  |        telnet node  -  80x24  -  ANSI recommended            |\r\n"
        "  +--------------------------------------------------------------+" RESET "\r\n");
    if (login(&s)) main_menu(&s, started);
    else if (s.alive) send_text(&s, "\r\n" YELLOW "LOGIN FAILED" RESET "\r\n");
    shutdown(fd, SHUT_RDWR);
    close(fd);
}

static int parse_port(const char *text, unsigned short *port) {
    unsigned long n;
    if (parse_ulong(text, &n) < 0 || n > 65535) return -1;
    *port = (unsigned short)n;
    return 0;
}

int main(int argc, char **argv) {
    const char *host = "0.0.0.0";
    const char *data = "dist/bbs-c";
    unsigned short port = 6400;
    struct sockaddr_in address;
    int server_fd, one = 1;
    struct Store store;
    time_t started = time(NULL);
    for (int i = 1; i < argc; i++) {
        if (!strcmp(argv[i], "--host") && i + 1 < argc) host = argv[++i];
        else if (!strcmp(argv[i], "--data") && i + 1 < argc) data = argv[++i];
        else if (!strcmp(argv[i], "--port") && i + 1 < argc) {
            if (parse_port(argv[++i], &port) < 0) { fprintf(stderr, "invalid port\n"); return 2; }
        } else {
            fprintf(stderr, "usage: %s [--host IPv4] [--port 0-65535] [--data DIR]\n", argv[0]);
            return 2;
        }
    }
    if (init_store(&store, data) < 0) {
        fprintf(stderr, "telnetbbs-c: cannot initialize state in %s (invalid or unwritable state?)\n", data);
        return 1;
    }
    memset(&address, 0, sizeof(address));
    address.sin_family = AF_INET;
    address.sin_port = htons(port);
    if (inet_pton(AF_INET, host, &address.sin_addr) != 1) {
        fprintf(stderr, "telnetbbs-c: --host must be a numeric IPv4 address\n");
        return 2;
    }
    signal(SIGPIPE, SIG_IGN);
    server_fd = socket(AF_INET, SOCK_STREAM, 0);
    if (server_fd < 0) { perror("socket"); return 1; }
    setsockopt(server_fd, SOL_SOCKET, SO_REUSEADDR, &one, sizeof(one));
    if (bind(server_fd, (struct sockaddr *)&address, sizeof(address)) < 0 || listen(server_fd, LISTEN_BACKLOG) < 0) {
        perror("bind/listen"); close(server_fd); return 1;
    }
    if (port == 0) {
        socklen_t address_len = sizeof(address);
        if (getsockname(server_fd, (struct sockaddr *)&address, &address_len) == 0) port = ntohs(address.sin_port);
    }
    printf("telnetbbs-c listening on %s:%u  data=%s\n", host, (unsigned)port, data);
    printf("warning: Telnet is plaintext; use only on a trusted network or protected tunnel\n");
    fflush(stdout);
    for (;;) {
        int client = accept(server_fd, NULL, NULL);
        if (client < 0) {
            if (errno == EINTR) continue;
            perror("accept"); close(server_fd); return 1;
        }
        session(client, &store, started);
    }
}
