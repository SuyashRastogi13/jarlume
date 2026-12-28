package com.jarlume.auth.dto;

import com.jarlume.user.dto.UserResponse;

/**
 * Either signed in (token and user), or, when the email already has an account with a password,
 * a link to send along with that password.
 *
 * @param created true when a new account was made
 */
public record GoogleResponse(String token, UserResponse user, boolean created, String link, String email) {
}
