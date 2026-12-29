package com.jarlume.common.security;

import com.jarlume.common.config.AppProperties;
import io.jsonwebtoken.Claims;
import io.jsonwebtoken.JwtException;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import org.springframework.stereotype.Service;

import javax.crypto.SecretKey;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.Date;
import java.util.HexFormat;
import java.util.Optional;

/**
 * Creates and checks JSON Web Tokens.
 * A JWT is three Base64 parts: header.payload.signature. The signature is an
 * HMAC of the first two parts using our secret, so anyone can read the payload
 * but nobody can change it (or forge one) without the secret.
 */
@Service
public class JwtService {

    private static final String STAMP_CLAIM = "pws";
    private static final String REMEMBER_CLAIM = "rem";
    private static final String ROUND_CLAIM = "rnd";

    private final SecretKey key;
    private final Duration lifetime;
    private final Duration rememberLifetime;
    private final Clock clock;

    public JwtService(AppProperties props, Clock clock) {
        this.key = Keys.hmacShaKeyFor(props.jwt().secret().getBytes(StandardCharsets.UTF_8));
        this.lifetime = Duration.ofMinutes(props.jwt().expirationMinutes());
        this.rememberLifetime = Duration.ofMinutes(props.jwt().rememberMinutes());
        this.clock = clock;
    }

    /**
     * @param passwordHash the user's current password hash. A short fingerprint of it goes into the
     *                     token, so changing the password makes every older token stop working.
     * @param round        how often the person signed out everywhere; tokens from before the last time stop working.
     * @param remember     "Keep me signed in": the token lasts 30 days instead of one.
     */
    public String createToken(Long userId, String passwordHash, int round, boolean remember) {
        Instant now = clock.instant();
        var builder = Jwts.builder()
                .subject(String.valueOf(userId))
                .claim(STAMP_CLAIM, passwordStamp(passwordHash))
                .claim(ROUND_CLAIM, round);
        if (remember) builder.claim(REMEMBER_CLAIM, true);
        return builder
                .issuedAt(Date.from(now))
                .expiration(Date.from(now.plus(remember ? rememberLifetime : lifetime)))
                .signWith(key)
                .compact();
    }

    /** Proof, for 15 minutes, that Google said this email belongs to this Google account. It signs nobody in. */
    public String googleProof(String googleId, String email) {
        Instant now = clock.instant();
        return Jwts.builder().subject("google:" + googleId).claim("email", email)
                .expiration(Date.from(now.plus(Duration.ofMinutes(15)))).signWith(key).compact();
    }

    /** The Google id in such a proof, if it is valid and for this email. */
    public Optional<String> googleIdIn(String proof, String email) {
        try {
            Claims claims = Jwts.parser().verifyWith(key).clock(() -> Date.from(clock.instant())).build()
                    .parseSignedClaims(proof).getPayload();
            return claims.getSubject().startsWith("google:") && email.equals(claims.get("email", String.class))
                    ? Optional.of(claims.getSubject().substring("google:".length())) : Optional.empty();
        } catch (JwtException | IllegalArgumentException e) {
            return Optional.empty();
        }
    }

    /** What a valid token says: who it is for, and the password stamp and round it was issued with. */
    public record TokenData(AuthUser user, String passwordStamp, int round) {
    }

    /** What the token says if it is valid and not expired; empty otherwise. */
    public Optional<TokenData> parse(String token) {
        try {
            Claims claims = Jwts.parser()
                    .verifyWith(key)
                    .clock(() -> Date.from(clock.instant()))
                    .build()
                    .parseSignedClaims(token)
                    .getPayload();
            AuthUser user = new AuthUser(Long.valueOf(claims.getSubject()),
                    Boolean.TRUE.equals(claims.get(REMEMBER_CLAIM, Boolean.class)));
            Integer round = claims.get(ROUND_CLAIM, Integer.class); // not in tokens from before 29 December 2026
            return Optional.of(new TokenData(user, claims.get(STAMP_CLAIM, String.class), round == null ? 0 : round));
        } catch (JwtException | IllegalArgumentException e) {
            return Optional.empty();
        }
    }

    /** A hash of a hash, so it reveals nothing useful about the password. */
    static String passwordStamp(String passwordHash) {
        try {
            byte[] digest = MessageDigest.getInstance("SHA-256").digest(passwordHash.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(digest, 0, 8);
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }
}
