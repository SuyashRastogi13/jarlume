package com.jarlume.common.security;

import com.jarlume.common.exception.TooManyRequestsException;
import com.jarlume.common.security.IpRateLimiter.Action;
import org.junit.jupiter.api.Test;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneId;
import java.time.ZoneOffset;

import static org.assertj.core.api.Assertions.assertThatThrownBy;

class IpRateLimiterTest {

    private Instant now = Instant.parse("2026-12-29T06:00:00Z");
    private final Clock clock = new Clock() {
        @Override public ZoneId getZone() { return ZoneOffset.UTC; }
        @Override public Clock withZone(ZoneId zone) { return this; }
        @Override public Instant instant() { return now; }
    };
    private final IpRateLimiter limiter = new IpRateLimiter(clock, 1, 1, 1, 1, 1, 2, 1, 2);

    @Test
    void theLimitForADayIsNotForgottenAfterAnHour() {
        limiter.acquire(Action.SIGN_UP_CODES, "everybody");
        limiter.acquire(Action.SIGN_UP_CODES, "everybody");
        now = now.plus(Duration.ofHours(23));
        limiter.cleanUp();
        assertThatThrownBy(() -> limiter.acquire(Action.SIGN_UP_CODES, "everybody")).isInstanceOf(TooManyRequestsException.class)
                .hasMessage("Too many people signed up today. Please try again tomorrow.");
        now = now.plus(Duration.ofHours(2));
        limiter.acquire(Action.SIGN_UP_CODES, "everybody");
    }

    @Test
    void oneAccountsManySavesDoNotStopAnother() {
        limiter.acquire(Action.SAVE, "user 1");
        limiter.acquire(Action.SAVE, "user 1");
        assertThatThrownBy(() -> limiter.acquire(Action.SAVE, "user 1")).isInstanceOf(TooManyRequestsException.class);
        limiter.acquire(Action.SAVE, "user 2");
    }
}
