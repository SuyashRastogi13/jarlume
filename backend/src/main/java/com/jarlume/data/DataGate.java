package com.jarlume.data;

import com.jarlume.common.exception.TooManyRequestsException;
import com.jarlume.common.security.AuthUser;
import com.jarlume.common.security.IpRateLimiter;
import com.jarlume.common.security.IpRateLimiter.Action;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.servlet.HandlerInterceptor;
import org.springframework.web.servlet.config.annotation.InterceptorRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.Semaphore;
import java.util.concurrent.TimeUnit;

/**
 * Lets only two very big saves or loads happen at the same moment. One save may be 12 MB and needs many
 * times that in memory, so a handful at once could stop a small server for everybody. The others wait
 * their turn, and the website tries again by itself. Ordinary accounts are far below this and never wait.
 * It runs before the request is read.
 */
@Configuration
@RequiredArgsConstructor
public class DataGate implements HandlerInterceptor, WebMvcConfigurer {

    static final int BIG_ONES = 2, PER_PERSON = 3;
    private static final long BIG_SAVE = 256 * 1024, BIG_LOAD = 5_000, PATIENCE_SECONDS = 10;
    private static final String BUSY = "The server is busy right now. Please try again in a moment.";
    private static final String TAKEN = DataGate.class.getName();

    private final IpRateLimiter limiter;
    private final BookStore store;
    private final Semaphore big = new Semaphore(BIG_ONES, true);
    private final Map<Long, Integer> inside = new ConcurrentHashMap<>();

    @Override
    public void addInterceptors(InterceptorRegistry registry) {
        registry.addInterceptor(this).addPathPatterns("/api/data");
    }

    @Override
    public boolean preHandle(HttpServletRequest request, HttpServletResponse response, Object handler) throws InterruptedException {
        if (request.getAttribute(TAKEN) != null || SecurityContextHolder.getContext().getAuthentication() == null
                || !(SecurityContextHolder.getContext().getAuthentication().getPrincipal() instanceof AuthUser me)) return true;
        boolean save = request.getMethod().equals("PUT");
        if (save) limiter.acquire(Action.SAVE, "user " + me.id());
        if (inside.merge(me.id(), 1, Integer::sum) > PER_PERSON) {
            leave(me.id());
            throw new TooManyRequestsException(BUSY);
        }
        boolean isBig;
        try {
            long size = request.getContentLengthLong();
            isBig = save ? size < 0 || size > BIG_SAVE : store.countExpenses(me.id()) > BIG_LOAD;
            if (isBig && !big.tryAcquire(PATIENCE_SECONDS, TimeUnit.SECONDS)) throw new TooManyRequestsException(BUSY);
        } catch (InterruptedException | RuntimeException e) {
            leave(me.id());
            throw e;
        }
        request.setAttribute(TAKEN, new long[]{me.id(), isBig ? 1 : 0});
        return true;
    }

    @Override
    public void afterCompletion(HttpServletRequest request, HttpServletResponse response, Object handler, Exception ex) {
        if (request.getAttribute(TAKEN) instanceof long[] taken) {
            request.removeAttribute(TAKEN);
            big.release((int) taken[1]);
            leave(taken[0]);
        }
    }

    private void leave(long id) {
        inside.computeIfPresent(id, (k, n) -> n > 1 ? n - 1 : null);
    }
}
