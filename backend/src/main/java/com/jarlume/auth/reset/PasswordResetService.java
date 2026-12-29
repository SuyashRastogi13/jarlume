package com.jarlume.auth.reset;

import com.jarlume.auth.LoginAttemptLimiter;
import com.jarlume.common.config.AppProperties;
import com.jarlume.common.exception.BadRequestException;
import com.jarlume.common.mail.Mailer;
import com.jarlume.data.BookStore;
import com.jarlume.user.User;
import com.jarlume.user.UserRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.Base64;
import java.util.HexFormat;
import java.util.Locale;

/**
 * "Forgot password": email a one-time link, then let the user pick a new password.
 *
 * Safety rules:
 * - The answer is the same whether or not the email has an account, so nobody
 *   can use this form to find out who is registered.
 * - The token is 32 random bytes; only its SHA-256 hash is stored.
 * - A link works once and expires after 30 minutes.
 * - At most 3 links per account per hour.
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class PasswordResetService {

    static final Duration LIFETIME = Duration.ofMinutes(30);
    static final int MAX_PER_HOUR = 3;

    private final UserRepository userRepository;
    private final PasswordResetTokenRepository tokenRepository;
    private final PasswordEncoder passwordEncoder;
    private final Mailer mailer;
    private final BookStore bookStore;
    private final LoginAttemptLimiter loginLimiter;
    private final AppProperties props;
    private final Clock clock;
    private final SecureRandom random = new SecureRandom();

    @Transactional
    public void requestReset(String rawEmail) {
        String email = rawEmail.trim().toLowerCase(Locale.ROOT);
        User user = userRepository.findByEmailIgnoreCase(email).orElse(null);
        if (user == null) {
            log.info("Password reset asked for an email with no account; nothing sent");
            return; // Same reply as a real account; see the class comment.
        }
        tokenRepository.lockUser(user.getId());
        Instant now = clock.instant();
        if (tokenRepository.countByUserIdAndCreatedAtAfter(user.getId(), now.minus(Duration.ofHours(1))) >= MAX_PER_HOUR) {
            log.info("Password reset limit reached for user {}", user.getId());
            return;
        }
        byte[] bytes = new byte[32];
        random.nextBytes(bytes);
        String token = Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);

        PasswordResetToken entity = new PasswordResetToken();
        entity.setUser(user);
        entity.setTokenHash(hash(token));
        entity.setExpiresAt(now.plus(LIFETIME));
        tokenRepository.save(entity);

        // After the "#", so the token never reaches a server log or another website.
        mailer.passwordReset(user, bookStore.words(user.getId()), props.baseUrl() + "/reset-password#" + token);
    }

    @Transactional
    public void resetPassword(String token, String newPassword) {
        Instant now = clock.instant();
        PasswordResetToken entity = tokenRepository.findByTokenHash(hash(token))
                .filter(t -> t.getUsedAt() == null && t.getExpiresAt().isAfter(now))
                .orElseThrow(() -> new BadRequestException(
                        "This link has expired or was already used. Ask for a new one."));
        User user = entity.getUser();
        user.setPasswordHash(passwordEncoder.encode(newPassword));
        user.setHasPassword(true);
        entity.setUsedAt(now);
        tokenRepository.markAllUsed(user.getId(), now);
        // A fresh password should not stay locked by earlier wrong guesses.
        loginLimiter.succeeded(user.getEmail());
    }

    static String hash(String token) {
        try {
            byte[] digest = MessageDigest.getInstance("SHA-256").digest(token.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(digest);
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }
}
