package com.jarlume.user.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

/** From the unsubscribe link in an email: the user id and its signature. */
public record UnsubscribeRequest(@NotNull Long u, @NotBlank @Size(max = 64) String t) {
}
