package com.jarlume.common.security;

/**
 * The logged-in user, as known from a valid JWT. Controllers receive it with
 * @AuthenticationPrincipal AuthUser user, and pass user.id() to services.
 * This is the ONLY source of "who is calling"; ids sent by the browser are never trusted.
 *
 * @param remember true when the user ticked "Keep me signed in", so a refreshed token keeps the long lifetime.
 */
public record AuthUser(Long id, boolean remember) {
}
