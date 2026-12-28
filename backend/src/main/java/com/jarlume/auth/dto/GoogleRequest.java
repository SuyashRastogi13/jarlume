package com.jarlume.auth.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/**
 * What the website has after Google sent the person back.
 *
 * @param verifier the secret half of the code challenge, so a stolen code is of no use
 * @param lang     the language of the welcome email, for a new account
 */
public record GoogleRequest(@NotBlank @Size(max = 2000) String code, @NotBlank @Size(max = 128) String verifier,
                            @Size(max = 5) String lang, boolean remember, boolean reminderEmails) {
}
