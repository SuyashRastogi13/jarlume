package com.jarlume.data;

import com.jarlume.common.exception.TooManyRequestsException;
import com.jarlume.common.security.AuthUser;
import com.jarlume.common.security.IpRateLimiter;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.mockito.Mockito;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThatThrownBy;

class DataGateTest {

    private final DataGate gate = new DataGate(Mockito.mock(IpRateLimiter.class), Mockito.mock(BookStore.class));

    @AfterEach
    void signOut() {
        SecurityContextHolder.clearContext();
    }

    private MockHttpServletRequest enter(long who, int bytes) throws Exception {
        SecurityContextHolder.getContext().setAuthentication(new UsernamePasswordAuthenticationToken(new AuthUser(who, false), null, List.of()));
        var request = new MockHttpServletRequest("PUT", "/api/data");
        request.setContent(new byte[bytes]);
        gate.preHandle(request, new MockHttpServletResponse(), this);
        return request;
    }

    private void leave(MockHttpServletRequest request) {
        gate.afterCompletion(request, new MockHttpServletResponse(), this, null);
    }

    @Test
    void onePersonCanDoThreeThingsAtOnceAndNobodyElseIsHeldUp() throws Exception {
        var first = enter(1, 10);
        enter(1, 10);
        enter(1, 10);
        assertThatThrownBy(() -> enter(1, 10)).isInstanceOf(TooManyRequestsException.class);
        enter(2, 10);
        leave(first);
        enter(1, 10);
    }

    @Test
    void whileTwoBigSavesRunOrdinaryOnesGoOn() throws Exception {
        var big = enter(1, 300_000);
        enter(2, 300_000);
        enter(3, 1000);
        assertThatThrownBy(() -> enter(4, 300_000)).isInstanceOf(TooManyRequestsException.class);
        leave(big);
        leave(enter(4, 300_000));
    }
}
