package com.jarlume.auth;

import com.jarlume.support.IntegrationTest;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

import java.time.Duration;
import java.time.LocalDateTime;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;

class AuthApiTest extends IntegrationTest {

    private Map<String, Object> login(String email, String password, boolean remember) {
        return Map.of("email", email, "password", password, "remember", remember);
    }

    @Test
    void signUpSignInAndSeeYourself() throws Exception {
        Person who = signUp();
        assertThat(reply(as(who, get("/api/users/me")), 200).get("email").asString()).isEqualTo(who.email());
        assertThat(mailTo(who, "Welcome").text()).contains("Hi Asha", "https://jarlume.test/unsubscribe?u=");
        var in = reply(body(post("/api/auth/login"), login(who.email().toUpperCase(), "secret123", false)), 200);
        assertThat(in.get("user").get("fullName").asString()).isEqualTo("Asha Rao");
        assertThat(in.toString()).doesNotContain("password", "$2a$");
    }

    @Test
    void oneAccountPerEmail() throws Exception {
        Person who = signUp();
        reply(body(post("/api/auth/register"), Map.of("fullName", "B", "email", who.email().toUpperCase(), "password", "secret123")), 409);
    }

    @ParameterizedTest
    @ValueSource(strings = {"short1", "onlyletters", "12345678", "अआइईउऊऋएऐओऔकखगघचछजझटठडढतथद12"})
    void weakPasswordsAreRefused(String password) throws Exception {
        var r = reply(body(post("/api/auth/register"), Map.of("fullName", "A", "email", "a@example.com", "password", password)), 400);
        assertThat(r.get("fields").get("password").asString()).contains("8 to 72");
    }

    @Test
    void sameAnswerForUnknownEmailAndWrongPassword() throws Exception {
        Person who = signUp();
        var wrong = reply(body(post("/api/auth/login"), login(who.email(), "nope12345", false)), 401);
        var unknown = reply(body(post("/api/auth/login"), login("nobody@example.com", "nope12345", false)), 401);
        assertThat(wrong.get("message")).isEqualTo(unknown.get("message"));
    }

    @Test
    void fiveWrongPasswordsLockTheEmailForAWhile() throws Exception {
        Person who = signUp();
        for (int i = 0; i < 5; i++) reply(body(post("/api/auth/login"), login(who.email(), "nope12345", false)), 401);
        reply(body(post("/api/auth/login"), login(who.email(), "secret123", false)), 429);
        at(LocalDateTime.of(2026, 12, 24, 12, 16));
        reply(body(post("/api/auth/login"), login(who.email(), "secret123", false)), 200);
    }

    @Test
    void staysSignedInForOneDayOrThirty() throws Exception {
        Person who = signUp();
        Person day = new Person(who.email(), reply(body(post("/api/auth/login"), login(who.email(), "secret123", false)), 200).get("token").asString());
        Person month = new Person(who.email(), reply(body(post("/api/auth/login"), login(who.email(), "secret123", true)), 200).get("token").asString());
        at(LocalDateTime.of(2026, 12, 24, 12, 0).plus(Duration.ofHours(25)));
        reply(as(day, get("/api/users/me")), 401);
        reply(as(month, get("/api/users/me")), 200);
        at(LocalDateTime.of(2027, 1, 24, 12, 0));
        reply(as(month, get("/api/users/me")), 401);
    }

    @Test
    void forgottenPassword() throws Exception {
        Person who = signUp();
        reply(body(post("/api/auth/forgot-password"), Map.of("email", who.email())), 202);
        String text = mailTo(who, "new password").text(), token = text.substring(text.indexOf("/reset-password#") + 16).trim();
        assertThat(jdbc.queryForObject("SELECT token_hash FROM password_reset_tokens", String.class)).isNotEqualTo(token);

        reply(body(post("/api/auth/reset-password"), Map.of("token", token, "password", "brandnew1")), 204);
        reply(as(who, get("/api/users/me")), 401); // signed out everywhere
        reply(body(post("/api/auth/login"), login(who.email(), "brandnew1", false)), 200);
        reply(body(post("/api/auth/reset-password"), Map.of("token", token, "password", "another12")), 400); // works once
    }

    @Test
    void resetLinksExpireAndAreLimited() throws Exception {
        Person who = signUp();
        for (int i = 0; i < 5; i++) reply(body(post("/api/auth/forgot-password"), Map.of("email", who.email())), 202);
        String text = mailTo(who, "new password").text(), token = text.substring(text.indexOf("/reset-password#") + 16).trim();
        assertThat(jdbc.queryForObject("SELECT count(*) FROM password_reset_tokens", Integer.class)).isEqualTo(3);
        at(LocalDateTime.of(2026, 12, 24, 12, 31));
        reply(body(post("/api/auth/reset-password"), Map.of("token", token, "password", "brandnew1")), 400);
        reply(body(post("/api/auth/forgot-password"), Map.of("email", "nobody@example.com")), 202); // same answer
    }

    @Test
    void signingOutEverywhereEndsEverySignInOfThatPersonOnly() throws Exception {
        Person who = signUp(), other = signUp();
        Person phone = new Person(who.email(), reply(body(post("/api/auth/login"), login(who.email(), "secret123", true)), 200).get("token").asString());
        reply(as(who, post("/api/users/me/sign-out-everywhere")), 204);
        for (Person device : java.util.List.of(who, phone)) {
            var r = mvc.perform(as(device, get("/api/data"))).andReturn().getResponse();
            assertThat(r.getStatus()).isEqualTo(401);
            assertThat(r.getHeader("X-Signed-Out")).isEqualTo("everywhere");
        }
        reply(as(other, get("/api/data")), 200);
        String again = reply(body(post("/api/auth/login"), login(who.email(), "secret123", true)), 200).get("token").asString();
        reply(as(new Person(who.email(), again), get("/api/data")), 200);
    }

    @Test
    void changingThePasswordSignsOutOtherDevices() throws Exception {
        Person who = signUp();
        reply(as(who, body(put("/api/users/me/password"), Map.of("currentPassword", "wrong1234", "newPassword", "brandnew1"))), 400);
        var r = reply(as(who, body(put("/api/users/me/password"), Map.of("currentPassword", "secret123", "newPassword", "brandnew1"))), 200);
        reply(as(who, get("/api/users/me")), 401);
        reply(as(new Person(who.email(), r.get("token").asString()), get("/api/users/me")), 200);
    }

    @Test
    void deletingTheAccountDeletesEverything() throws Exception {
        Person who = signUpWithSample();
        reply(as(who, body(delete("/api/users/me"), Map.of("password", "wrong1234"))), 400);
        reply(as(who, body(delete("/api/users/me"), Map.of("password", "secret123"))), 204);
        reply(as(who, get("/api/users/me")), 401);
        assertThat(jdbc.queryForObject("SELECT (SELECT count(*) FROM books) + (SELECT count(*) FROM expenses)", Integer.class)).isZero();
    }

    @Test
    void emailSwitchesAndUnsubscribe() throws Exception {
        Person who = signUp();
        String text = mailTo(who, "Welcome").text(), q = text.substring(text.indexOf("?u=") + 3).trim();
        long id = Long.parseLong(q.split("&t=")[0]);
        reply(body(post("/api/email/unsubscribe"), Map.of("u", id, "t", "x".repeat(32))), 400);
        reply(body(post("/api/email/unsubscribe"), Map.of("u", id, "t", q.split("&t=")[1])), 204);
        assertThat(reply(as(who, get("/api/users/me")), 200).get("summaryEmails").asBoolean()).isFalse();
        var on = reply(as(who, body(put("/api/users/me/emails"), Map.of("summaryEmails", true, "reminderEmails", false))), 200);
        assertThat(on.get("summaryEmails").asBoolean()).isTrue();
        assertThat(on.get("reminderEmails").asBoolean()).isFalse();
    }

    @Test
    void forgedTokensAreRefused() throws Exception {
        Person who = signUp();
        String[] parts = who.token().split("\\.");
        reply(as(new Person("x", parts[0] + "." + parts[1] + "." + parts[2].substring(1) + "A"), get("/api/data")), 401);
        reply(as(new Person("x", "nonsense"), get("/api/data")), 401);
        reply(get("/api/data"), 401);
    }

    @Test
    void guessesSentTogetherAreAllCounted() throws Exception {
        Person who = signUp();
        assertThat(together(40, () -> body(post("/api/auth/login"), login(who.email(), "nope12345", false))))
                .containsEntry(401, 5L).containsEntry(429, 35L);
        together(20, () -> body(post("/api/auth/forgot-password"), Map.of("email", who.email())));
        assertThat(jdbc.queryForObject("SELECT count(*) FROM password_reset_tokens", Integer.class)).isEqualTo(3);
    }

    @Test
    void thePasswordCantBeGuessedFromASignedInDevice() throws Exception {
        Person who = signUp();
        for (int i = 0; i < 5; i++) reply(as(who, body(delete("/api/users/me"), Map.of("password", "wrong1234"))), 400);
        reply(as(who, body(delete("/api/users/me"), Map.of("password", "secret123"))), 429);
        reply(as(who, body(put("/api/users/me/password"), Map.of("currentPassword", "secret123", "newPassword", "brandnew1"))), 429);
        at(LocalDateTime.of(2026, 12, 24, 12, 16));
        reply(as(who, body(delete("/api/users/me"), Map.of("password", "secret123"))), 204);
    }
}
