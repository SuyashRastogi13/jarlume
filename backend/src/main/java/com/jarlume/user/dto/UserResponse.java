package com.jarlume.user.dto;

import com.jarlume.user.User;

/** Safe view of a user: no password hash. */
public record UserResponse(Long id, String email, String fullName, boolean summaryEmails, boolean reminderEmails, boolean hasPassword) {

    public static UserResponse from(User user) {
        return new UserResponse(user.getId(), user.getEmail(), user.getFullName(), user.isSummaryEmails(), user.isReminderEmails(), user.isHasPassword());
    }
}
