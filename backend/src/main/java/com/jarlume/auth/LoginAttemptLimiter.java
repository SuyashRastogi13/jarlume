package com.jarlume.auth;

import com.jarlume.common.exception.TooManyRequestsException;
import org.springframework.scheduling.annotation.Scheduled;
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
 *
 * A try is counted before the password is checked, so many guesses sent at the
 * same moment are counted too.
 */
@Component
public class LoginAttemptLimiter {

    static final int MAX_FAILURES = 5;
    static final Duration WINDOW = Duration.ofMinutes(15);

    private record Tries(int count, Instant firstAt) {
    }

    private final Map<String, Tries> tries = new ConcurrentHashMap<>();
    private final Clock clock;

    public LoginAttemptLimiter(Clock clock) {
        this.clock = clock;
    }

    /** Counts one try, or throws 429 when there were too many. Call succeeded() if the password was right. */
    public void tryOnce(String who) {
        Instant now = clock.instant();
        Tries t = tries.compute(who, (k, old) -> old == null || expired(old, now)
                ? new Tries(1, now) : new Tries(Math.min(old.count(), MAX_FAILURES) + 1, old.firstAt()));
        if (t.count() > MAX_FAILURES) {
            long minutes = Duration.between(now, t.firstAt().plus(WINDOW)).toMinutes() + 1;
            throw new TooManyRequestsException("Too many wrong passwords. Try again in " + minutes + (minutes == 1 ? " minute." : " minutes."));
        }
    }

    public void succeeded(String who) {
        tries.remove(who);
    }

    /** Forgets old entries, so that made-up emails can't fill the memory. */
    @Scheduled(fixedDelay = 600_000)
    void cleanUp() {
        Instant now = clock.instant();
        tries.values().removeIf(t -> expired(t, now));
    }

    private static boolean expired(Tries t, Instant now) {
        return !now.isBefore(t.firstAt().plus(WINDOW));
    }
}
