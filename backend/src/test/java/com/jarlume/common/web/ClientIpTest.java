package com.jarlume.common.web;

import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockHttpServletRequest;

import static org.assertj.core.api.Assertions.assertThat;

class ClientIpTest {

    private static String of(String cloudflare, String forwarded) {
        var request = new MockHttpServletRequest();
        request.setRemoteAddr("10.0.0.1");
        if (cloudflare != null) request.addHeader("CF-Connecting-IP", cloudflare);
        if (forwarded != null) request.addHeader("X-Forwarded-For", forwarded);
        return ClientIp.of(request);
    }

    @Test
    void aMadeUpAddressChangesNothing() {
        assertThat(of("203.0.113.7", "1.2.3.4, 203.0.113.7")).isEqualTo("203.0.113.7");
        assertThat(of(null, "203.0.113.7, 10.1.1.1")).isEqualTo("203.0.113.7");
        assertThat(of(null, "example.com")).isEqualTo("10.0.0.1");
        assertThat(of(null, null)).isEqualTo("10.0.0.1");
    }

    @Test
    void oneIpv6CustomerCountsOnce() {
        assertThat(of("2001:db8:1:2:aaaa::1", null)).isEqualTo(of("2001:db8:1:2:bbbb::9", null)).isNotEqualTo(of("2001:db8:1:3::1", null));
    }
}
