package com.jarlume.common.mail;

import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.MediaType;
import org.springframework.web.client.RestClient;

import java.util.Base64;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/**
 * Picks how email is sent.
 *
 * Render's free plan blocks the usual email ports (SMTP 465/587), so we send
 * through Brevo's web API over normal HTTPS instead. Brevo's free plan allows
 * 300 emails a day. Set BREVO_API_KEY and MAIL_FROM (a sender address you
 * verified in Brevo). Without them, emails are written to the server log,
 * which is fine for local development.
 */
@Slf4j
@Configuration
public class MailConfig {

    @Bean
    public MailSender mailSender(@Value("${app.mail.brevo-api-key:}") String apiKey,
                                 @Value("${app.mail.from:}") String from,
                                 @Value("${app.mail.from-name:Jarlume}") String fromName) {
        if (apiKey.isBlank() || from.isBlank()) {
            log.info("Email is not set up (BREVO_API_KEY / MAIL_FROM); emails will be written to the log");
            return new LogOnly();
        }
        log.info("Email is set up with Brevo");
        return new Brevo(apiKey, from, fromName);
    }

    private static final class LogOnly implements MailSender {
        @Override
        public void send(Email email) {
            log.info("Email not sent (no email service). To: {} | {}{}\n{}", email.to(), email.subject(),
                    email.attachment() == null ? "" : " | with " + email.attachment().fileName(), email.text());
        }

        @Override
        public boolean isConfigured() {
            return false;
        }
    }

    private static final class Brevo implements MailSender {
        private final RestClient client;
        private final Map<String, String> sender;

        Brevo(String apiKey, String from, String fromName) {
            client = RestClient.builder().baseUrl("https://api.brevo.com/v3").defaultHeader("api-key", apiKey).build();
            sender = Map.of("name", fromName, "email", from);
        }

        @Override
        public void send(Email email) {
            Map<String, Object> body = new HashMap<>(Map.of(
                    "sender", sender,
                    "to", List.of(Map.of("email", email.to(), "name", email.toName())),
                    "subject", email.subject(),
                    // Brevo takes one kind of body per email and makes the plain text itself.
                    "htmlContent", email.html()));
            if (email.attachment() != null) {
                body.put("attachment", List.of(Map.of("name", email.attachment().fileName(),
                        "content", Base64.getEncoder().encodeToString(email.attachment().content()))));
            }
            // A refusal (wrong key, blocked IP, sender not verified) throws with Brevo's reason in the message.
            client.post().uri("/smtp/email").contentType(MediaType.APPLICATION_JSON).body(body).retrieve().toBodilessEntity();
        }

        @Override
        public boolean isConfigured() {
            return true;
        }
    }
}
