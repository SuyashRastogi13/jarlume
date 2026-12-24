package com.jarlume.common.web;

import jakarta.servlet.http.HttpServletRequest;

/**
 * The caller's IP address. On Render every request passes through Render's proxy,
 * which puts the real client IP first in X-Forwarded-For (Render sets this value
 * itself, so a client can't fake it). Without the header (local runs), the
 * socket's address is used.
 */
public final class ClientIp {

    private ClientIp() {
    }

    public static String of(HttpServletRequest request) {
        String forwarded = request.getHeader("X-Forwarded-For");
        if (forwarded != null && !forwarded.isBlank()) {
            String first = forwarded.split(",")[0].trim();
            if (!first.isEmpty() && first.length() <= 64) {
                return first;
            }
        }
        return request.getRemoteAddr();
    }
}
