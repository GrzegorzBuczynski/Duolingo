package com.mojelingo.auth;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

import org.springframework.stereotype.Component;

/**
 * Prosta ochrona przed zgadywaniem hasel: po MAX_FAILURES nieudanych probach na konto - blokada na LOCK.
 * W pamieci procesu (jeden serwer); restart czysci liczniki.
 */
@Component
public class LoginAttempts {

    static final int MAX_FAILURES = 5;
    static final Duration LOCK = Duration.ofMinutes(1);

    private record Entry(int failures, Instant lockedUntil) {
    }

    private final Map<String, Entry> entries = new ConcurrentHashMap<>();
    private final Clock clock;

    public LoginAttempts(Clock clock) {
        this.clock = clock;
    }

    public boolean isLocked(String username) {
        Entry e = entries.get(key(username));
        return e != null && e.lockedUntil() != null && clock.instant().isBefore(e.lockedUntil());
    }

    public void failed(String username) {
        entries.compute(key(username), (k, e) -> {
            int failures = (e == null || e.lockedUntil() != null ? 0 : e.failures()) + 1;
            return failures >= MAX_FAILURES ? new Entry(0, clock.instant().plus(LOCK)) : new Entry(failures, null);
        });
    }

    public void succeeded(String username) {
        entries.remove(key(username));
    }

    private static String key(String username) {
        return username == null ? "" : username.trim().toLowerCase(Locale.ROOT);
    }
}
