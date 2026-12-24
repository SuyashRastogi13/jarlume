package com.jarlume.user.dto;

import jakarta.validation.constraints.NotBlank;

/** Deleting an account needs the current password, so a borrowed logged-in browser can't do it. */
public record DeleteAccountRequest(@NotBlank String password) {
}
