package com.jarlume.common.security;

import com.jarlume.common.exception.TooManyRequestsException;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayDeque;
import java.util.Deque;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Limits how often one IP address may use the public sign-in endpoints, so a script
 * can't create thousands of accounts, flood people's inboxes with welcome or reset
 * emails (and use up the free email quota), or try passwords across many accounts.
 *
 * The limits are generous on purpose: a whole class on one college Wi-Fi shares an IP.
 * Kept in memory, which is fine for one server instance (a restart resets it).
 */
@Component
public class IpRateLimiter {

    public enum Action {
        REGISTER(Duration.ofHours(1)),
        LOGIN(Duration.ofMinutes(15)),
        PASSWORD_RESET(Duration.ofHours(1)),
        SHARE_VIEW(Duration.ofHours(1)),
        /** Counted per account, not per address. */
        PDF(Duration.ofHours(1));

        final Duration window;

        Action(Duration window) {
            this.window = window;
        }
    }

    private final Map<String, Deque<Instant>> calls = new ConcurrentHashMap<>();
    private final Map<Action, Integer> limits;
    private final Clock clock;

    public IpRateLimiter(Clock clock,
                         @Value("${app.rate-limit.register-per-hour:20}") int registerPerHour,
                         @Value("${app.rate-limit.login-per-15-min:60}") int loginPer15Min,
                         @Value("${app.rate-limit.password-reset-per-hour:10}") int resetPerHour,
                         @Value("${app.rate-limit.share-views-per-hour:600}") int shareViewsPerHour,
                         @Value("${app.rate-limit.pdfs-per-hour:40}") int pdfsPerHour) {
        this.clock = clock;
        this.limits = Map.of(Action.REGISTER, registerPerHour, Action.LOGIN, loginPer15Min,
                Action.PASSWORD_RESET, resetPerHour, Action.SHARE_VIEW, shareViewsPerHour, Action.PDF, pdfsPerHour);
    }

    /** Counts one request from this IP, or throws 429 if it is over the limit. */
    public void acquire(Action action, String ip) {
        Instant now = clock.instant();
        Deque<Instant> times = calls.computeIfAbsent(action + "|" + ip, k -> new ArrayDeque<>());
        synchronized (times) {
            dropOld(times, now, action.window);
            if (times.size() >= limits.get(action)) {
                throw new TooManyRequestsException(action == Action.PDF ? "That is a lot of downloads. Please try again in an hour."
                        : "Too many attempts from your network. Please try again later.");
            }
            times.addLast(now);
        }
    }

    /** Forgets idle entries every 10 minutes so memory doesn't grow forever. */
    @Scheduled(fixedDelay = 600_000)
    void cleanUp() {
        Instant now = clock.instant();
        calls.entrySet().removeIf(e -> {
            synchronized (e.getValue()) {
                dropOld(e.getValue(), now, Duration.ofHours(1));
                return e.getValue().isEmpty();
            }
        });
    }

    private static void dropOld(Deque<Instant> times, Instant now, Duration window) {
        while (!times.isEmpty() && !times.peekFirst().isAfter(now.minus(window))) {
            times.pollFirst();
        }
    }
}
