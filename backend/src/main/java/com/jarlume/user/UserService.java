package com.jarlume.user;

import com.jarlume.auth.LoginAttemptLimiter;
import com.jarlume.common.exception.BadRequestException;
import com.jarlume.common.exception.NotFoundException;
import com.jarlume.user.dto.ChangePasswordRequest;
import com.jarlume.user.dto.DeleteAccountRequest;
import com.jarlume.user.dto.EmailSettingsRequest;
import com.jarlume.user.dto.UserResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.ZoneId;

@Service
@RequiredArgsConstructor
public class UserService {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final LoginAttemptLimiter limiter;

    @Transactional(readOnly = true)
    public User getUser(Long userId) {
        return userRepository.findById(userId).orElseThrow(() -> new NotFoundException("User not found"));
    }

    /** Who is signed in. Also remembers their time zone, so emails arrive at a sensible hour. */
    @Transactional
    public UserResponse getMe(Long userId, ZoneId zone) {
        User user = getUser(userId);
        if (zone != null && !zone.getId().equals(user.getTimeZone()) && zone.getId().length() <= 60) {
            user.setTimeZone(zone.getId());
        }
        return UserResponse.from(user);
    }

    @Transactional
    public void changePassword(Long userId, ChangePasswordRequest request) {
        User user = getUser(userId);
        if (!isPassword(user, request.currentPassword())) {
            throw new BadRequestException("Your current password is not right.");
        }
        if (passwordEncoder.matches(request.newPassword(), user.getPasswordHash())) {
            throw new BadRequestException("Choose a password different from the current one.");
        }
        user.setPasswordHash(passwordEncoder.encode(request.newPassword()));
        // No save() needed: inside a transaction, JPA writes changes to managed entities on commit ("dirty checking").
    }

    /** Limited like signing in, so a sign-in taken from someone's device can't be used to guess the password. */
    private boolean isPassword(User user, String password) {
        String who = "user " + user.getId();
        limiter.tryOnce(who);
        boolean right = passwordEncoder.matches(password, user.getPasswordHash());
        if (right) limiter.succeeded(who);
        return right;
    }

    @Transactional
    public void signOutEverywhere(Long userId) {
        userRepository.nextSignInRound(userId);
    }

    @Transactional
    public UserResponse setEmails(Long userId, EmailSettingsRequest request) {
        User user = getUser(userId);
        user.setSummaryEmails(request.summaryEmails());
        user.setReminderEmails(request.reminderEmails());
        return UserResponse.from(user);
    }

    @Transactional
    public void deleteAccount(Long userId, DeleteAccountRequest request) {
        User user = getUser(userId);
        if (!user.isHasPassword()) {
            if (request.email() == null || !request.email().trim().equalsIgnoreCase(user.getEmail())) {
                throw new BadRequestException("That is not the email of this account.");
            }
        } else if (request.password() == null || !isPassword(user, request.password())) {
            throw new BadRequestException("Your password is not right.");
        }
        userRepository.deleteWithEverything(user.getId());
    }
}
