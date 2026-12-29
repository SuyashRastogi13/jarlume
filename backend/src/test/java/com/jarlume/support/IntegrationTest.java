package com.jarlume.support;

import com.jarlume.common.mail.MailSender;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.context.annotation.Primary;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;
import tools.jackson.databind.node.ObjectNode;

import java.time.*;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.CopyOnWriteArrayList;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Base class for API tests. Starts the whole app against the local PostgreSQL
 * (docker compose up -d) and calls it through MockMvc. The tests have a schema of
 * their own in the database, so they never touch what you saved while trying the site.
 */
@SpringBootTest(properties = {
        "spring.datasource.url=${DB_URL:jdbc:postgresql://localhost:5432/jarlume}?currentSchema=test",
        "spring.flyway.default-schema=test",
        "app.base-url=https://jarlume.test",
        "app.jobs.summary-enabled=false", "app.jobs.reminders-enabled=false", "app.jobs.rates-enabled=false",
        "app.leaked-passwords-url=",
        // Every test signs up from the same address; keep the per-address limits out of the way.
        "app.rate-limit.register-per-hour=100000", "app.rate-limit.login-per-15-min=100000", "app.rate-limit.password-reset-per-hour=100000",
        "app.rate-limit.sign-up-codes-per-day=100000"})
@AutoConfigureMockMvc
@Import(IntegrationTest.Doubles.class)
public abstract class IntegrationTest {

    protected static final ZoneId INDIA = ZoneId.of("Asia/Kolkata");

    @Autowired protected MockMvc mvc;
    @Autowired protected JsonMapper json;
    @Autowired protected JdbcTemplate jdbc;
    @Autowired protected TestClock clock;
    @Autowired protected Outbox outbox;

    @BeforeEach
    void startAt() {
        at(LocalDateTime.of(2026, 12, 24, 12, 0));
        outbox.sent.clear();
        outbox.broken = false;
    }

    @AfterEach
    void empty() {
        jdbc.update("DELETE FROM users");
        jdbc.update("DELETE FROM signups");
        jdbc.update("DELETE FROM exchange_rates");
    }

    /** Sets the time it is in India. */
    protected void at(LocalDateTime india) {
        clock.now = india.atZone(INDIA).toInstant();
    }

    protected MockHttpServletRequestBuilder body(MockHttpServletRequestBuilder req, Object body) {
        return req.contentType(MediaType.APPLICATION_JSON).content(body instanceof String s ? s : json.writeValueAsString(body))
                .header("X-Timezone", INDIA.getId());
    }

    protected MockHttpServletRequestBuilder as(Person who, MockHttpServletRequestBuilder req) {
        return req.header("Authorization", "Bearer " + who.token()).header("X-Timezone", INDIA.getId());
    }

    protected JsonNode reply(MockHttpServletRequestBuilder req, int expected) throws Exception {
        String text = mvc.perform(req).andExpect(status().is(expected)).andReturn().getResponse().getContentAsString(java.nio.charset.StandardCharsets.UTF_8);
        return text.isEmpty() ? json.nullNode() : json.readTree(text);
    }

    /** Sends the same request many times at one moment, and counts the replies by their status. */
    protected Map<Integer, Long> together(int times, java.util.function.Supplier<MockHttpServletRequestBuilder> request) throws Exception {
        try (var pool = java.util.concurrent.Executors.newFixedThreadPool(times)) {
            var start = new java.util.concurrent.CountDownLatch(1);
            var replies = java.util.stream.IntStream.range(0, times).mapToObj(i -> pool.submit(() -> {
                start.await();
                return mvc.perform(request.get()).andReturn().getResponse().getStatus();
            })).toList();
            start.countDown();
            Map<Integer, Long> out = new java.util.TreeMap<>();
            for (var reply : replies) out.merge(reply.get(), 1L, Long::sum);
            return out;
        }
    }

    public record Person(String email, String token) {
    }

    protected Person signUp() throws Exception {
        String email = "p-" + UUID.randomUUID() + "@example.com";
        return new Person(email, signUp("Asha Rao", email).get("token").asString());
    }

    /** Signs up with the password secret123, code and all. */
    protected JsonNode signUp(String name, String email) throws Exception {
        String signup = reply(body(post("/api/auth/register"), Map.of("fullName", name, "email", email, "password", "secret123")), 200).get("signup").asString();
        String code = codeFor(email);
        outbox.sent.removeIf(e -> e.to().equals(email)); // tests count only the emails that come after
        return reply(body(post("/api/auth/register/confirm"), Map.of("signup", signup, "code", code)), 201);
    }

    /** The code in the newest email to this address. */
    protected String codeFor(String email) {
        return outbox.sent.stream().filter(e -> e.to().equals(email) && e.subject().contains("Jarlume code"))
                .reduce((a, b) -> b).orElseThrow().subject().substring(0, 6);
    }

    /** What the website's sample data looks like, as the website sends it. */
    protected ObjectNode sample() throws Exception {
        try (var in = IntegrationTest.class.getResourceAsStream("/sample.json")) {
            return (ObjectNode) json.readTree(in);
        }
    }

    /** Someone who signed up and saved the website's sample data. */
    protected Person signUpWithSample() throws Exception {
        return signUpWith((ObjectNode) sample().get("book"));
    }

    protected Person signUpWith(ObjectNode book) throws Exception {
        Person who = signUp();
        ObjectNode save = json.createObjectNode().put("base", 0);
        save.set("book", book);
        save.set("months", months(sample().get("expenses")));
        reply(as(who, body(put("/api/data"), save)), 200);
        return who;
    }

    protected ObjectNode months(JsonNode expenses) {
        ObjectNode months = json.createObjectNode();
        for (JsonNode e : expenses) {
            String month = e.get("date").asString().substring(0, 7);
            if (!months.has(month)) months.putArray(month);
            months.withArray(month).add(e);
        }
        return months;
    }

    /** Emails go out on another thread, so wait for them a little. */
    protected MailSender.Email mailTo(Person who, String subjectPart) throws InterruptedException {
        for (int i = 0; i < 100; i++) {
            for (MailSender.Email e : outbox.sent) if (e.to().equals(who.email()) && e.subject().contains(subjectPart)) return e;
            Thread.sleep(20);
        }
        throw new AssertionError("No email about \"" + subjectPart + "\" in " + outbox.sent.stream().map(MailSender.Email::subject).toList());
    }

    public static class TestClock extends Clock {
        volatile Instant now = Instant.now();

        @Override public ZoneId getZone() { return ZoneOffset.UTC; }
        @Override public Clock withZone(ZoneId zone) { return Clock.fixed(now, zone); }
        @Override public Instant instant() { return now; }
    }

    public static class Outbox implements MailSender {
        public final List<Email> sent = new CopyOnWriteArrayList<>();
        public volatile boolean broken;

        @Override public void send(Email email) {
            if (broken) throw new IllegalStateException("The email service is down");
            sent.add(email);
        }

        @Override public boolean isConfigured() { return true; }
    }

    @TestConfiguration
    static class Doubles {
        @Bean @Primary TestClock testClock() { return new TestClock(); }
        @Bean @Primary Outbox outbox() { return new Outbox(); }
    }
}
