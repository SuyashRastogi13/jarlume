package com.jarlume.user.dto;

import jakarta.validation.constraints.Size;

/**
 * Deleting an account needs the current password, so a borrowed logged-in browser can't do it.
 * Someone who only signs in with Google has none and types their email instead.
 */
public record DeleteAccountRequest(@Size(max = 128) String password, @Size(max = 255) String email) {
}
