package com.jarlume.auth.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/**
 * Checked automatically because the controller uses @Valid.
 *
 * @param lang the language the website is in, for the welcome email
 * @param remember "keep me signed in"; on when left out
 * @param reminderEmails their permission for reminder emails; off when left out
 */
public record RegisterRequest(
        @NotBlank @Size(max = 100) String fullName,
        @NotBlank @Email @Size(max = 255) String email,
        @Password String password,
        @Size(max = 5) String lang,
        Boolean remember,
        Boolean reminderEmails) {
}
