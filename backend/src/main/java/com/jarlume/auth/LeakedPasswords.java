package com.jarlume.auth;

import com.jarlume.common.exception.BadRequestException;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.Duration;
import java.util.HexFormat;

/**
 * Refuses new passwords that are in the lists of passwords stolen from other websites, because those
 * are the first ones attackers try. The lists are those of Have I Been Pwned (free, no key).
 *
 * The password never leaves this server: only the first 5 of the 40 characters of its hash are sent,
 * and the service answers with every leaked hash that starts like that. The rest is compared here.
 * If the service can't be reached, the password is accepted, so nobody is kept from signing up.
 */
@Slf4j
@Component
public class LeakedPasswords {

    private final String url;
    private final RestClient http;

    public LeakedPasswords(@Value("${app.leaked-passwords-url}") String url) {
        this.url = url.trim();
        var requests = new SimpleClientHttpRequestFactory();
        requests.setConnectTimeout(Duration.ofSeconds(3));
        requests.setReadTimeout(Duration.ofSeconds(3));
        // With padding, the length of the reply gives nothing away either.
        http = RestClient.builder().requestFactory(requests).defaultHeader("Add-Padding", "true").defaultHeader("User-Agent", "Jarlume").build();
    }

    public void refuse(String password) {
        if (!url.isEmpty() && isLeaked(password)) {
            throw new BadRequestException("This password was leaked from another website. Choose a different one.");
        }
    }

    private boolean isLeaked(String password) {
        String hash = sha1(password), start = hash.substring(0, 5), rest = hash.substring(5) + ":";
        try {
            String reply = http.get().uri(url + start).retrieve().body(String.class);
            // Lines such as "0018A45C4D1DEF81644B54AB7F969B88D65:21"; a made-up one, for padding, ends in ":0".
            return reply != null && reply.lines().map(String::strip).anyMatch(line -> line.startsWith(rest) && !line.endsWith(":0"));
        } catch (RuntimeException e) {
            log.warn("The list of leaked passwords could not be reached: {}", e.getClass().getSimpleName());
            return false;
        }
    }

    /** SHA-1 because the lists use it. Our own copy of a password is hashed with BCrypt. */
    private static String sha1(String text) {
        try {
            return HexFormat.of().withUpperCase().formatHex(MessageDigest.getInstance("SHA-1").digest(text.getBytes(StandardCharsets.UTF_8)));
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }
}
