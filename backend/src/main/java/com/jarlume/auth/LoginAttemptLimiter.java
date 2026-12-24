package com.jarlume.auth;

import com.jarlume.common.exception.TooManyRequestsException;
import org.springframework.stereotype.Component;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Slows down password guessing: after 5 wrong passwords for one email within
 * 15 minutes, logins for that email are refused until the window passes.
 * A correct login resets the count. Kept in memory (one server instance).
 */
@Component
public class LoginAttemptLimiter {

    static final int MAX_FAILURES = 5;
    static final Duration WINDOW = Duration.ofMinutes(15);

    private record Failures(int count, Instant firstAt) {
    }

    private final Map<String, Failures> failures = new ConcurrentHashMap<>();
    private final Clock clock;

    public LoginAttemptLimiter(Clock clock) {
        this.clock = clock;
    }

    public void checkAllowed(String email) {
        Failures f = current(email);
        if (f != null && f.count() >= MAX_FAILURES) {
            long minutes = Duration.between(clock.instant(), f.firstAt().plus(WINDOW)).toMinutes() + 1;
            throw new TooManyRequestsException("Too many wrong passwords. Try again in " + minutes + (minutes == 1 ? " minute." : " minutes."));
        }
    }

    public void recordFailure(String email) {
        Instant now = clock.instant();
        failures.compute(email, (k, f) -> f == null || expired(f, now)
                ? new Failures(1, now) : new Failures(f.count() + 1, f.firstAt()));
    }

    public void recordSuccess(String email) {
        failures.remove(email);
    }

    private Failures current(String email) {
        Failures f = failures.get(email);
        if (f != null && expired(f, clock.instant())) {
            failures.remove(email, f);
            return null;
        }
        return f;
    }

    private static boolean expired(Failures f, Instant now) {
        return !now.isBefore(f.firstAt().plus(WINDOW));
    }
}
