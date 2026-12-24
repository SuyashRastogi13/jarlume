package com.jarlume.auth.dto;

import com.jarlume.user.dto.UserResponse;

/** What the website gets after signing up or in: the token to keep, and who signed in. */
public record AuthResponse(String token, UserResponse user) {
}
