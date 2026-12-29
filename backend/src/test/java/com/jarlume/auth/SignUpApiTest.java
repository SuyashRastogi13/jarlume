package com.jarlume.auth;

import com.jarlume.support.IntegrationTest;
import org.junit.jupiter.api.Test;

import java.time.LocalDateTime;
import java.util.HashMap;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;

/** Nobody can make an account with an email they can't read. */
class SignUpApiTest extends IntegrationTest {

    private static final String EMAIL = "asha@example.com";

    private String start(String password) throws Exception {
        return reply(body(post("/api/auth/register"), Map.of("fullName", "Asha Rao", "email", "Asha@Example.com", "password", password,
                "lang", "de", "reminderEmails", true)), 200).get("signup").asString();
    }

    private Map<String, Object> code(String signup, String code) {
        return Map.of("signup", signup, "code", code);
    }

    private static String wrong(String code) {
        return code.equals("123456") ? "654321" : "123456";
    }

    private int users() {
        return jdbc.queryForObject("SELECT count(*) FROM users", Integer.class);
    }

    @Test
    void theAccountIsMadeOnlyWithTheCode() throws Exception {
        String signup = start("secret123"), code = codeForGerman();
        assertThat(users()).isZero();
        reply(body(post("/api/auth/login"), Map.of("email", EMAIL, "password", "secret123", "remember", true)), 401);
        assertThat(jdbc.queryForMap("SELECT * FROM signups").toString()).doesNotContain(code, signup, "secret123");
        reply(body(post("/api/auth/register/confirm"), code(signup, wrong(code))), 400);
        assertThat(users()).isZero();
        var in = reply(body(post("/api/auth/register/confirm"), code(signup, code)), 201);
        assertThat(in.get("user").get("email").asString()).isEqualTo(EMAIL);
        assertThat(in.get("user").get("reminderEmails").asBoolean()).isTrue();
        assertThat(jdbc.queryForObject("SELECT time_zone FROM users", String.class)).isEqualTo("Asia/Kolkata");
        assertThat(jdbc.queryForObject("SELECT count(*) FROM signups", Integer.class)).isZero();
        reply(body(post("/api/auth/register/confirm"), code(signup, code)), 400); // works once
        reply(body(post("/api/auth/login"), Map.of("email", EMAIL, "password", "secret123", "remember", true)), 200);
    }

    private String codeForGerman() {
        var mail = outbox.sent.getLast();
        assertThat(mail.to()).isEqualTo(EMAIL);
        assertThat(mail.text()).contains("Hallo Asha", "30 Minuten");
        assertThat(mail.html()).contains(mail.subject().substring(0, 6));
        return mail.subject().substring(0, 6);
    }

    @Test
    void someoneElsesSignUpWithYourEmailGetsNothingFromYourCode() throws Exception {
        String theirs = start("attacker1"), mine = start("secret123"), code = codeForGerman();
        String theirCode = outbox.sent.getFirst().subject().substring(0, 6);
        if (!theirCode.equals(code)) reply(body(post("/api/auth/register/confirm"), code(theirs, code)), 400);
        reply(body(post("/api/auth/register/confirm"), code(mine, code)), 201);
        reply(body(post("/api/auth/register/confirm"), code(theirs, theirCode)), 400);
        reply(body(post("/api/auth/login"), Map.of("email", EMAIL, "password", "attacker1", "remember", true)), 401);
    }

    @Test
    void fiveWrongGuessesEndTheCode() throws Exception {
        String signup = start("secret123"), code = codeForGerman();
        for (int i = 0; i < 5; i++) reply(body(post("/api/auth/register/confirm"), code(signup, wrong(code))), 400);
        reply(body(post("/api/auth/register/confirm"), code(signup, code)), 400);
        String again = reply(body(post("/api/auth/register/new-code"), Map.of("signup", signup)), 200).get("signup").asString();
        reply(body(post("/api/auth/register/confirm"), code(again, codeForGerman())), 201);
    }

    @Test
    void codesEndAfterHalfAnHourAndAreLimited() throws Exception {
        String signup = start("secret123"), code = codeForGerman();
        at(LocalDateTime.of(2026, 12, 24, 12, 31));
        reply(body(post("/api/auth/register/confirm"), code(signup, code)), 400);
        for (int i = 0; i < 4; i++) reply(body(post("/api/auth/register/new-code"), Map.of("signup", signup)), 200);
        reply(body(post("/api/auth/register/new-code"), Map.of("signup", signup)), 429);
        at(LocalDateTime.of(2026, 12, 25, 12, 1));
        reply(body(post("/api/auth/register/new-code"), Map.of("signup", signup)), 400); // forgotten after a day
        reply(body(post("/api/auth/register/confirm"), new HashMap<>(Map.of("signup", "nonsense", "code", "12345"))), 400);
    }

    @Test
    void saysSoWhenTheEmailCannotBeSent() throws Exception {
        outbox.broken = true;
        var r = reply(body(post("/api/auth/register"), Map.of("fullName", "Asha", "email", EMAIL, "password", "secret123")), 503);
        assertThat(r.get("message").asString()).contains("could not be sent").doesNotContain("down");
        assertThat(jdbc.queryForObject("SELECT count(*) FROM signups", Integer.class)).isZero();
    }

    @Test
    void onlyANameIsPutInTheEmailWithTheCode() throws Exception {
        for (String name : new String[]{"www.prize.test/prize", "prize.test", "http://prize.test", "<b>Hi</b>", "Call+123456"}) {
            reply(body(post("/api/auth/register"), Map.of("fullName", name, "email", "p" + Math.abs(name.hashCode()) + "@example.com", "password", "secret123")), 200);
            var mail = outbox.sent.getLast();
            assertThat(mail.text() + mail.html() + mail.toName()).doesNotContain(name, "Hi ");
        }
        for (String name : new String[]{"आशा", "J.", "Anne-Marie", "O'Neil", "José"}) {
            reply(body(post("/api/auth/register"), Map.of("fullName", name, "email", "q" + Math.abs(name.hashCode()) + "@example.com", "password", "secret123")), 200);
            assertThat(outbox.sent.getLast().text()).startsWith("Hi " + name + ",");
        }
    }

    @Test
    void codesAskedForTogetherAreAllCounted() throws Exception {
        assertThat(together(20, () -> body(post("/api/auth/register"), Map.of("fullName", "Asha", "email", EMAIL, "password", "secret123"))))
                .containsEntry(200, 5L).containsEntry(429, 15L);
        assertThat(outbox.sent).hasSize(5);
    }
}
