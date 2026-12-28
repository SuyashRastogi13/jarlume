package com.jarlume.auth.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/**
 * @param remember true keeps this device signed in for 30 days instead of one
 * @param google   from GoogleResponse.link: from now on Google opens this account too
 */
public record LoginRequest(@NotBlank @Email @Size(max = 255) String email, @NotBlank @Size(max = 128) String password,
                           boolean remember, @Size(max = 2000) String google) {
}
