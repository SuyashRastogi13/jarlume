package com.jarlume.user.dto;

import jakarta.validation.constraints.NotNull;

public record EmailSettingsRequest(@NotNull Boolean summaryEmails, @NotNull Boolean reminderEmails) {
}
