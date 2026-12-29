package com.jarlume.auth;

import com.jarlume.auth.dto.AuthResponse;
import com.jarlume.auth.dto.GoogleRequest;
import com.jarlume.auth.dto.GoogleResponse;
import com.jarlume.auth.dto.LoginRequest;
import com.jarlume.auth.dto.RegisterRequest;
import com.jarlume.auth.google.GoogleClient.Profile;
import com.jarlume.common.exception.ConflictException;
import com.jarlume.common.mail.Mailer;
import com.jarlume.common.security.JwtService;
import com.jarlume.common.text.Words;
import com.jarlume.data.BookStore;
import com.jarlume.user.User;
import com.jarlume.user.UserRepository;
import com.jarlume.user.UserService;
import com.jarlume.user.dto.UserResponse;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.ZoneId;
import java.util.Locale;
import java.util.UUID;

/** Signing up and signing in. */
@Service
public class AuthService {

    private final UserRepository userRepository;
    private final UserService userService;
    private final BookStore bookStore;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;
    private final LoginAttemptLimiter loginLimiter;
    private final Mailer mailer;
    /** Checked when an email has no account, so the reply takes as long as for one that has. */
    private final String nobodysHash;

    public AuthService(UserRepository userRepository, UserService userService, BookStore bookStore, PasswordEncoder passwordEncoder,
                       JwtService jwtService, LoginAttemptLimiter loginLimiter, Mailer mailer) {
        this.userRepository = userRepository;
        this.userService = userService;
        this.bookStore = bookStore;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
        this.loginLimiter = loginLimiter;
        this.mailer = mailer;
        this.nobodysHash = passwordEncoder.encode("nobody");
    }

    @Transactional
    public AuthResponse register(RegisterRequest request, ZoneId zone) {
        String email = normalize(request.email());
        if (userRepository.existsByEmailIgnoreCase(email)) {
            throw new ConflictException("There is already an account with this email. Sign in instead.");
        }
        User user = new User(email, passwordEncoder.encode(request.password()), request.fullName().trim());
        if (zone != null) user.setTimeZone(zone.getId());
        user.setReminderEmails(Boolean.TRUE.equals(request.reminderEmails()));
        userRepository.saveAndFlush(user);
        bookStore.create(user.getId());
        mailer.welcome(user, Words.in(request.lang()));
        return toResponse(user, !Boolean.FALSE.equals(request.remember()));
    }

    public AuthResponse login(LoginRequest request) {
        String email = normalize(request.email());
        loginLimiter.checkAllowed(email);
        User user = userRepository.findByEmailIgnoreCase(email).orElse(null);
        boolean right = passwordEncoder.matches(request.password(), user == null ? nobodysHash : user.getPasswordHash());
        if (user == null || !right) {
            loginLimiter.recordFailure(email);
            // Same message for "no such email" and "wrong password", so nobody can find out which emails have an account.
            throw new BadCredentialsException("Wrong email or password");
        }
        loginLimiter.recordSuccess(email);
        if (request.google() != null) {
            String googleId = jwtService.googleIdIn(request.google(), email).orElse(null);
            if (googleId != null) {
                user.setGoogleId(googleId);
                userRepository.save(user);
            }
        }
        return toResponse(user, request.remember());
    }

    /**
     * Someone Google vouches for. Known by their Google number: signed in. New email: a new account.
     * An email that has an account with a password: signed in to it, and the old password stops working, on every
     * device. Sign-up doesn't check emails, so somebody else may have made that account and would still know it.
     * Only when Google can't tell whose the mailbox is today is the password asked for once instead.
     */
    @Transactional
    public GoogleResponse google(Profile google, GoogleRequest request, ZoneId zone) {
        String email = normalize(google.email());
        User user = userRepository.findByGoogleId(google.id()).orElse(null);
        if (user == null) {
            user = userRepository.findByEmailIgnoreCase(email).orElse(null);
            if (user != null) {
                if (!google.ownsEmail()) return new GoogleResponse(null, null, false, jwtService.googleProof(google.id(), email), email);
                user.setPasswordHash(passwordEncoder.encode(UUID.randomUUID().toString()));
                user.setHasPassword(false);
                user.setGoogleId(google.id());
            }
        }
        boolean created = user == null;
        if (created) {
            String name = google.name().isBlank() ? email.substring(0, email.indexOf('@')) : google.name().strip();
            user = new User(email, passwordEncoder.encode(UUID.randomUUID().toString()), name.substring(0, Math.min(100, name.length())));
            user.setHasPassword(false);
            user.setGoogleId(google.id());
            if (zone != null) user.setTimeZone(zone.getId());
            user.setReminderEmails(request.reminderEmails());
            userRepository.saveAndFlush(user);
            bookStore.create(user.getId());
            mailer.welcome(user, Words.in(request.lang()));
        }
        AuthResponse in = toResponse(user, request.remember());
        return new GoogleResponse(in.token(), in.user(), created, null, null);
    }

    /** A fresh token for a signed-in user, after a password change made all older tokens stop working. */
    public AuthResponse freshToken(Long userId, boolean remember) {
        return toResponse(userService.getUser(userId), remember);
    }

    private AuthResponse toResponse(User user, boolean remember) {
        return new AuthResponse(jwtService.createToken(user.getId(), user.getPasswordHash(), remember), UserResponse.from(user));
    }

    private static String normalize(String email) {
        return email.trim().toLowerCase(Locale.ROOT);
    }
}
