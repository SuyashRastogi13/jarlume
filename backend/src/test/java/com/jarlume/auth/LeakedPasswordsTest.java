package com.jarlume.auth;

import com.jarlume.support.IntegrationTest;
import com.sun.net.httpserver.HttpServer;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.Test;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;

import java.net.InetSocketAddress;
import java.util.List;
import java.util.Map;
import java.util.concurrent.CopyOnWriteArrayList;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;

/** With a stand-in for Have I Been Pwned that knows only "password1". */
class LeakedPasswordsTest extends IntegrationTest {

    private static final List<String> ASKED = new CopyOnWriteArrayList<>();
    private static volatile int status = 200;
    private static final HttpServer SERVICE = start();

    private static HttpServer start() {
        try {
            HttpServer server = HttpServer.create(new InetSocketAddress("localhost", 0), 0);
            server.createContext("/range/", call -> {
                ASKED.add(call.getRequestURI().toString());
                // SHA-1 of password1 is E38AD214943DAAD1D64C102FAEC29DE4AFE9DA3D; that of secret123 is F2B14F68EB995FACB3A1C35287B778D5BD785511
                byte[] reply = "214943DAAD1D64C102FAEC29DE4AFE9DA3D:2413945\r\nF68EB995FACB3A1C35287B778D5BD785511:0\r\n".getBytes();
                call.sendResponseHeaders(status, reply.length);
                call.getResponseBody().write(reply);
                call.close();
            });
            server.start();
            return server;
        } catch (java.io.IOException e) {
            throw new java.io.UncheckedIOException(e);
        }
    }

    @DynamicPropertySource
    static void address(DynamicPropertyRegistry settings) {
        settings.add("app.leaked-passwords-url", () -> "http://localhost:" + SERVICE.getAddress().getPort() + "/range/");
    }

    @AfterAll
    static void stop() {
        SERVICE.stop(0);
    }

    private Map<String, Object> form(String password) {
        return Map.of("fullName", "Asha", "email", "asha@example.com", "password", password);
    }

    @Test
    void leakedPasswordsAreRefusedEverywhere() throws Exception {
        ASKED.clear();
        assertThat(reply(body(post("/api/auth/register"), form("password1")), 400).get("message").asString()).contains("leaked", "different");
        assertThat(outbox.sent).isEmpty();
        assertThat(ASKED).containsExactly("/range/E38AD"); // five characters, and nothing else

        Person who = signUp(); // with secret123, which is only padding here
        reply(as(who, body(put("/api/users/me/password"), Map.of("currentPassword", "secret123", "newPassword", "password1"))), 400);
        reply(body(post("/api/auth/forgot-password"), Map.of("email", who.email())), 202);
        String text = mailTo(who, "new password").text(), token = text.substring(text.indexOf("/reset-password#") + 16).trim();
        reply(body(post("/api/auth/reset-password"), Map.of("token", token, "password", "password1")), 400);
        reply(body(post("/api/auth/reset-password"), Map.of("token", token, "password", "brandnew1")), 204); // the link still works
    }

    @Test
    void signingUpWorksWhenTheListIsAway() throws Exception {
        status = 503;
        try {
            reply(body(post("/api/auth/register"), form("password1")), 200);
        } finally {
            status = 200;
        }
    }
}
