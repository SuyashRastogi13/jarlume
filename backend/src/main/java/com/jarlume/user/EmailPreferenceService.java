package com.jarlume.user;

import com.jarlume.common.config.AppProperties;
import com.jarlume.common.exception.BadRequestException;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.MessageDigest;
import java.util.Base64;

/**
 * The unsubscribe link put in every email that isn't about a password.
 *
 * The link carries the user id and an HMAC of it, signed with a key derived from the
 * server secret. Nobody can make a valid link for another user, and the link needs no login,
 * so it works from any mail app. It only ever turns emails OFF.
 */
@Service
@RequiredArgsConstructor
public class EmailPreferenceService {

    private final UserRepository userRepository;
    private final AppProperties props;

    /** The link to show in an email, e.g. https://site/unsubscribe?u=12&t=abc… */
    public String unsubscribeLink(Long userId) {
        return props.baseUrl() + "/unsubscribe?u=" + userId + "&t=" + sign(userId);
    }

    @Transactional
    public void unsubscribe(Long userId, String token) {
        if (!MessageDigest.isEqual(sign(userId).getBytes(StandardCharsets.UTF_8), token.getBytes(StandardCharsets.UTF_8))) {
            throw new BadRequestException("This link is not complete. You can turn emails off under Your account instead.");
        }
        // A deleted account simply has nothing left to unsubscribe.
        userRepository.findById(userId).ifPresent(user -> {
            user.setSummaryEmails(false);
            user.setReminderEmails(false);
        });
    }

    String sign(Long userId) {
        try {
            byte[] key = ("unsubscribe:" + props.jwt().secret()).getBytes(StandardCharsets.UTF_8);
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(new SecretKeySpec(key, "HmacSHA256"));
            byte[] sig = mac.doFinal(String.valueOf(userId).getBytes(StandardCharsets.UTF_8));
            return Base64.getUrlEncoder().withoutPadding().encodeToString(sig).substring(0, 32);
        } catch (GeneralSecurityException e) {
            throw new IllegalStateException(e);
        }
    }
}
