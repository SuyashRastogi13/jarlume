package com.jarlume.auth.signup;

import com.jarlume.auth.dto.RegisterRequest;
import com.jarlume.auth.dto.SignUpStarted;
import com.jarlume.common.exception.BadRequestException;
import com.jarlume.common.exception.ConflictException;
import com.jarlume.common.exception.TooManyRequestsException;
import com.jarlume.common.exception.UnavailableException;
import com.jarlume.common.mail.Mailer;
import com.jarlume.common.security.IpRateLimiter;
import com.jarlume.common.text.Words;
import com.jarlume.user.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionTemplate;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.sql.Timestamp;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneId;
import java.util.Base64;
import java.util.HexFormat;
import java.util.Locale;

/**
 * Checks that a new person's email is really theirs, before there is an account.
 *
 * The sign-up form is kept aside and a 6-digit code goes to the email. The browser gets a random text
 * that names this one sign-up. The code counts only together with that text, so somebody who starts a
 * sign-up with another person's email gains nothing when that person types a code of their own.
 *
 * - A code works for 30 minutes and can be typed wrong 5 times.
 * - At most 5 codes go to one email in an hour.
 * - Only hashes of the text and the code are stored.
 */
@Service
@RequiredArgsConstructor
public class SignUpService {

    static final Duration LIFETIME = Duration.ofMinutes(30), KEPT = Duration.ofDays(1);
    static final int MAX_TRIES = 5, MAX_CODES_PER_HOUR = 5;

    /** A sign-up as it waits for its code. */
    public record Waiting(String email, String passwordHash, String fullName, String timeZone, String lang,
                          boolean remember, boolean reminderEmails) {
    }

    private static final RowMapper<Waiting> WAITING = (rs, n) -> new Waiting(rs.getString("email"), rs.getString("password_hash"),
            rs.getString("full_name"), rs.getString("time_zone"), rs.getString("lang"), rs.getBoolean("remember"), rs.getBoolean("reminder_emails"));

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final Mailer mailer;
    private final JdbcTemplate jdbc;
    private final TransactionTemplate transactions;
    private final IpRateLimiter limiter;
    private final Clock clock;
    private final SecureRandom random = new SecureRandom();

    public SignUpStarted start(RegisterRequest request, ZoneId zone) {
        String email = request.email().trim().toLowerCase(Locale.ROOT);
        return sendCode(new Waiting(email, passwordEncoder.encode(request.password()), request.fullName().trim(),
                zone == null || zone.getId().length() > 60 ? "UTC" : zone.getId(), request.lang(),
                !Boolean.FALSE.equals(request.remember()), Boolean.TRUE.equals(request.reminderEmails())));
    }

    /** The same sign-up with a new code, for an email that got lost or came too late. */
    public SignUpStarted newCode(String signup) {
        return sendCode(jdbc.query("SELECT * FROM signups WHERE token_hash = ? AND created_at > ?", WAITING, hash(signup), ago(KEPT))
                .stream().findFirst().orElseThrow(() -> new BadRequestException("Please fill in the form again.")));
    }

    /** The sign-up this code belongs to. Every call counts as a try, also when it fails. */
    public Waiting check(String signup, String code) {
        // Counted in the same statement that reads it, so many guesses at one moment are counted too.
        String right = jdbc.queryForList("UPDATE signups SET tries = tries + 1 WHERE token_hash = ? AND tries < ? AND created_at > ? RETURNING code_hash",
                String.class, hash(signup), MAX_TRIES, ago(LIFETIME)).stream().findFirst()
                .orElseThrow(() -> new BadRequestException("This code does not work any more. Ask for a new one."));
        if (!right.equals(hash(signup + code))) throw new BadRequestException("That is not the code we sent. Use the one in the newest email.");
        return jdbc.queryForObject("SELECT * FROM signups WHERE token_hash = ?", WAITING, hash(signup));
    }

    /** Once the account is there, nothing of its sign-ups is kept. */
    public void forget(String email) {
        jdbc.update("DELETE FROM signups WHERE email = ?", email);
    }

    private SignUpStarted sendCode(Waiting w) {
        if (userRepository.existsByEmailIgnoreCase(w.email())) {
            throw new ConflictException("There is already an account with this email. Sign in instead.");
        }
        jdbc.update("DELETE FROM signups WHERE created_at <= ?", ago(KEPT));
        byte[] bytes = new byte[32];
        random.nextBytes(bytes);
        String signup = Base64.getUrlEncoder().withoutPadding().encodeToString(bytes), code = "%06d".formatted(random.nextInt(1_000_000));
        transactions.executeWithoutResult(t -> {
            keep(w, signup, code);
            // Brevo sends 300 emails a day for free. Password resets and alerts must still get through.
            limiter.acquire(IpRateLimiter.Action.SIGN_UP_CODES, "everybody");
        });
        try {
            // Sent while the person waits: without it they can't go on, so they should hear if it failed.
            mailer.signUpCode(w.email(), w.fullName(), Words.in(w.lang()), code);
        } catch (RuntimeException e) {
            jdbc.update("DELETE FROM signups WHERE token_hash = ?", hash(signup));
            throw new UnavailableException("The email with the code could not be sent. Check the address, or try again in a few minutes.", e);
        }
        return new SignUpStarted(signup);
    }

    /** Counts and writes down in one go: codes asked for at the same moment wait for each other. */
    private void keep(Waiting w, String signup, String code) {
        jdbc.queryForList("SELECT 1 FROM pg_advisory_xact_lock(hashtext(?))", w.email());
        Integer sent = jdbc.queryForObject("SELECT count(*) FROM signups WHERE email = ? AND created_at > ?", Integer.class, w.email(), ago(Duration.ofHours(1)));
        if (sent >= MAX_CODES_PER_HOUR) throw new TooManyRequestsException("Too many codes were sent to this email. Try again in an hour.");
        jdbc.update("""
                INSERT INTO signups (token_hash, code_hash, email, password_hash, full_name, time_zone, lang, remember, reminder_emails, created_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""", hash(signup), hash(signup + code), w.email(), w.passwordHash(), w.fullName(),
                w.timeZone(), w.lang(), w.remember(), w.reminderEmails(), Timestamp.from(clock.instant()));
    }

    private Timestamp ago(Duration time) {
        Instant then = clock.instant().minus(time);
        return Timestamp.from(then);
    }

    private static String hash(String text) {
        try {
            return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(text.getBytes(StandardCharsets.UTF_8)));
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }
}
