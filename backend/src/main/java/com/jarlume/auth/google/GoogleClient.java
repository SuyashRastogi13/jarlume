package com.jarlume.auth.google;

import com.jarlume.common.config.AppProperties;
import com.jarlume.common.exception.BadRequestException;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.MediaType;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.util.MultiValueMap;
import org.springframework.web.client.RestClient;
import org.springframework.web.util.UriComponentsBuilder;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

import java.nio.charset.StandardCharsets;
import java.time.Clock;
import java.time.Duration;
import java.util.Base64;
import java.util.Locale;
import java.util.Optional;
import java.util.Set;

/**
 * Talks to Google (OpenID Connect, authorization code with PKCE). The website sends the person to
 * page(); Google sends them back with a code that works once, and profile() swaps it for who they are.
 * Without a client id and secret from Google the button simply stays hidden.
 */
@Slf4j
@Component
public class GoogleClient {

    private static final Set<String> ISSUERS = Set.of("https://accounts.google.com", "accounts.google.com");

    /**
     * @param id        Google's number for the person, which stays the same when their email changes
     * @param ownsEmail true when Google itself runs the mailbox (Gmail or a Google Workspace), so the person has it
     *                  today. For any other address Google only checked it once, maybe years ago.
     */
    public record Profile(String id, String email, String name, boolean ownsEmail) {
    }

    private final String clientId, clientSecret, pageUrl, tokenUrl, redirect;
    private final JsonMapper json;
    private final Clock clock;
    private final RestClient http;

    public GoogleClient(AppProperties props, JsonMapper json, Clock clock,
                        @Value("${app.google.client-id:}") String clientId,
                        @Value("${app.google.client-secret:}") String clientSecret,
                        @Value("${app.google.page-url:https://accounts.google.com/o/oauth2/v2/auth}") String pageUrl,
                        @Value("${app.google.token-url:https://oauth2.googleapis.com/token}") String tokenUrl) {
        this.clientId = clientId.trim();
        this.clientSecret = clientSecret.trim();
        this.pageUrl = pageUrl;
        this.tokenUrl = tokenUrl;
        this.redirect = props.baseUrl() + "/google";
        this.json = json;
        this.clock = clock;
        var requests = new SimpleClientHttpRequestFactory();
        requests.setConnectTimeout(Duration.ofSeconds(10));
        requests.setReadTimeout(Duration.ofSeconds(10));
        this.http = RestClient.builder().requestFactory(requests).build();
    }

    /** Google's sign-in page for this website. The website adds its own state and code challenge. */
    public Optional<String> page() {
        if (clientId.isEmpty() || clientSecret.isEmpty()) return Optional.empty();
        return Optional.of(UriComponentsBuilder.fromUriString(pageUrl)
                .queryParam("client_id", "{id}").queryParam("redirect_uri", "{to}").queryParam("response_type", "code")
                .queryParam("scope", "{scope}").queryParam("prompt", "select_account")
                .encode().buildAndExpand(clientId, redirect, "openid email profile").toUriString());
    }

    public Profile profile(String code, String verifier) {
        if (page().isEmpty()) throw new BadRequestException("Signing in with Google did not work. Please try again.");
        MultiValueMap<String, String> form = new LinkedMultiValueMap<>();
        form.add("grant_type", "authorization_code");
        form.add("code", code);
        form.add("code_verifier", verifier);
        form.add("client_id", clientId);
        form.add("client_secret", clientSecret);
        form.add("redirect_uri", redirect);
        try {
            String reply = http.post().uri(tokenUrl).contentType(MediaType.APPLICATION_FORM_URLENCODED).body(form).retrieve().body(String.class);
            return read(json.readTree(reply).path("id_token").asString(""));
        } catch (RuntimeException e) {
            // A wrong key and an old code both end up here. The reply holds no secrets of ours.
            log.warn("Google sign-in failed: {}", e.getMessage());
            throw new BadRequestException("Signing in with Google did not work. Please try again.");
        }
    }

    /**
     * Reads the ID token. It came straight from Google over HTTPS in reply to our own secret, so by the
     * OpenID Connect rules (3.1.3.7) its signature need not be checked again; what it says still is.
     */
    Profile read(String idToken) {
        String[] parts = idToken.split("\\.");
        if (parts.length != 3) throw new IllegalStateException("no ID token in the reply");
        JsonNode t = json.readTree(new String(Base64.getUrlDecoder().decode(parts[1]), StandardCharsets.UTF_8));
        if (!ISSUERS.contains(t.path("iss").asString(""))) throw new IllegalStateException("the token is not from Google");
        if (!clientId.equals(t.path("aud").asString(""))) throw new IllegalStateException("the token is for another website");
        if (t.path("exp").asLong(0) < clock.instant().getEpochSecond() - 60) throw new IllegalStateException("the token is too old");
        String id = t.path("sub").asString(""), email = t.path("email").asString("");
        if (id.isEmpty() || email.isEmpty() || !t.path("email_verified").asBoolean(false)) throw new IllegalStateException("no verified email");
        boolean owns = email.toLowerCase(Locale.ROOT).endsWith("@gmail.com") || !t.path("hd").asString("").isEmpty();
        return new Profile(id, email, t.path("name").asString(""), owns);
    }
}
