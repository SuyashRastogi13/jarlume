package com.jarlume.auth;

import com.jarlume.support.IntegrationTest;
import com.sun.net.httpserver.HttpServer;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import tools.jackson.databind.JsonNode;

import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.util.Base64;
import java.util.HashMap;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;

/** "Continue with Google", against a stand-in for Google that runs inside the test. */
class GoogleApiTest extends IntegrationTest {

    private static HttpServer google;
    private static volatile String claims, asked;

    @DynamicPropertySource
    static void standIn(DynamicPropertyRegistry registry) throws Exception {
        google = HttpServer.create(new InetSocketAddress(InetAddress.getLoopbackAddress(), 0), 0);
        google.createContext("/token", call -> {
            asked = new String(call.getRequestBody().readAllBytes(), StandardCharsets.UTF_8);
            boolean good = asked.contains("code=right");
            byte[] reply = (good ? "{\"id_token\":\"e30." + Base64.getUrlEncoder().withoutPadding().encodeToString(claims.getBytes(StandardCharsets.UTF_8)) + ".x\"}"
                    : "{\"error\":\"invalid_grant\"}").getBytes(StandardCharsets.UTF_8);
            call.getResponseHeaders().add("Content-Type", "application/json");
            call.sendResponseHeaders(good ? 200 : 400, reply.length);
            call.getResponseBody().write(reply);
            call.close();
        });
        google.start();
        registry.add("app.google.client-id", () -> "our-id");
        registry.add("app.google.client-secret", () -> "our-secret");
        registry.add("app.google.token-url", () -> "http://localhost:" + google.getAddress().getPort() + "/token");
    }

    @AfterAll
    static void stop() {
        google.stop(0);
    }

    private void googleSays(Map<String, Object> changes) {
        Map<String, Object> all = new HashMap<>(Map.of("iss", "https://accounts.google.com", "aud", "our-id", "sub", "1122334455",
                "exp", clock.instant().getEpochSecond() + 3600, "email", "asha@example.com", "email_verified", true, "name", "Asha Rao"));
        all.putAll(changes);
        claims = json.writeValueAsString(all);
    }

    @BeforeEach
    void asUsual() {
        googleSays(Map.of());
    }

    private JsonNode come(String code, int expected) throws Exception {
        return reply(body(post("/api/auth/google"), Map.of("code", code, "verifier", "v", "remember", true, "reminderEmails", false)), expected);
    }

    @Test
    void thePageHasOurKeyAndNotTheSecret() throws Exception {
        assertThat(reply(get("/api/auth/google"), 200).get("page").asString())
                .startsWith("https://accounts.google.com/o/oauth2/v2/auth?client_id=our-id")
                .contains("scope=openid%20email%20profile", "jarlume.test").doesNotContain("our-secret");
    }

    @Test
    void aNewPersonGetsAnAccountAndTheNextTimeTheSameOne() throws Exception {
        JsonNode first = come("right", 200);
        assertThat(asked).contains("client_secret=our-secret", "code_verifier=v", "redirect_uri=https%3A%2F%2Fjarlume.test%2Fgoogle");
        assertThat(first.get("created").asBoolean()).isTrue();
        assertThat(first.get("user").get("hasPassword").asBoolean()).isFalse();
        Person who = new Person("asha@example.com", first.get("token").asString());
        assertThat(reply(as(who, get("/api/data")), 200).get("version").asInt()).isZero();
        googleSays(Map.of("email", "asha.new@example.com"));
        JsonNode again = come("right", 200);
        assertThat(again.get("created").asBoolean()).isFalse();
        assertThat(again.get("user").get("id")).isEqualTo(first.get("user").get("id"));
        reply(as(who, body(delete("/api/users/me"), Map.of("password", "x"))), 400);
        reply(as(who, body(delete("/api/users/me"), Map.of("email", "someone@example.com"))), 400);
        reply(as(who, body(delete("/api/users/me"), Map.of("email", "Asha@example.com"))), 204);
    }

    @Test
    void anOlderAccountOpensWithoutItsPasswordAndThatPasswordStops() throws Exception {
        for (Map<String, Object> mailbox : java.util.List.<Map<String, Object>>of(Map.of("email", "Ravi@gmail.com", "sub", "1"),
                Map.of("email", "ravi@company.example", "hd", "company.example", "sub", "2"))) {
            String email = mailbox.get("email").toString().toLowerCase();
            JsonNode before = reply(body(post("/api/auth/register"), Map.of("fullName", "Ravi", "email", email, "password", "secret123")), 201);
            googleSays(mailbox);
            JsonNode now = come("right", 200);
            assertThat(now.get("created").asBoolean()).isFalse();
            assertThat(now.get("user").get("id")).isEqualTo(before.get("user").get("id"));
            assertThat(now.get("user").get("hasPassword").asBoolean()).isFalse();
            reply(as(new Person(email, now.get("token").asString()), get("/api/data")), 200);
            // Whoever made the account with the password is out, on every device
            reply(as(new Person(email, before.get("token").asString()), get("/api/users/me")), 401);
            reply(body(post("/api/auth/login"), Map.of("email", email, "password", "secret123", "remember", true)), 401);
            assertThat(come("right", 200).get("user").get("id")).isEqualTo(before.get("user").get("id"));
        }
    }

    @Test
    void anAddressGoogleDoesNotRunIsJoinedOnlyWithItsPassword() throws Exception {
        Person who = signUp();
        googleSays(Map.of("email", who.email()));
        JsonNode r = come("right", 200);
        assertThat(r.has("token")).isFalse();
        String link = r.get("link").asString();
        reply(as(new Person(who.email(), link), get("/api/users/me")), 401);
        reply(body(post("/api/auth/login"), Map.of("email", who.email(), "password", "nope12345", "remember", true, "google", link)), 401);
        assertThat(come("right", 200).has("token")).isFalse();
        reply(body(post("/api/auth/login"), Map.of("email", who.email(), "password", "secret123", "remember", true, "google", link)), 200);
        JsonNode now = come("right", 200);
        assertThat(now.get("token").asString()).isNotBlank();
        assertThat(now.get("user").get("hasPassword").asBoolean()).isTrue();
    }

    @Test
    void aProofIsOnlyGoodForItsOwnEmail() throws Exception {
        Person victim = signUp(), other = signUp();
        googleSays(Map.of("email", victim.email()));
        String link = come("right", 200).get("link").asString();
        reply(body(post("/api/auth/login"), Map.of("email", other.email(), "password", "secret123", "remember", true, "google", link)), 200);
        assertThat(jdbc.queryForObject("SELECT count(*) FROM users WHERE google_id IS NOT NULL", Long.class)).isZero();
    }

    @Test
    void whatIsNotRightIsRefused() throws Exception {
        come("wrong", 400);
        for (Map<String, Object> bad : java.util.List.<Map<String, Object>>of(Map.of("aud", "another-site"), Map.of("iss", "https://evil.example"),
                Map.of("exp", 1000), Map.of("email_verified", false))) {
            googleSays(bad);
            come("right", 400);
        }
        assertThat(jdbc.queryForObject("SELECT count(*) FROM users", Long.class)).isZero();
    }
}
