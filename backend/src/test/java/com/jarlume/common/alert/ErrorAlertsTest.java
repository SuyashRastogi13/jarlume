package com.jarlume.common.alert;

import com.jarlume.common.mail.MailSender;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

import java.time.*;
import java.util.List;
import java.util.concurrent.CopyOnWriteArrayList;

import static org.assertj.core.api.Assertions.assertThat;

class ErrorAlertsTest {

    private static final Logger LOG = LoggerFactory.getLogger("com.jarlume.Something");

    private final List<MailSender.Email> sent = new CopyOnWriteArrayList<>();
    private Instant now = Instant.parse("2026-12-29T06:00:00Z");
    private final MailSender sender = new MailSender() {
        @Override public void send(Email email) { sent.add(email); }
        @Override public boolean isConfigured() { return true; }
    };
    private final Clock clock = new Clock() {
        @Override public ZoneId getZone() { return ZoneOffset.UTC; }
        @Override public Clock withZone(ZoneId zone) { return this; }
        @Override public Instant instant() { return now; }
    };
    private final ErrorAlerts alerts = new ErrorAlerts(sender, "owner@example.com", "Asia/Kolkata", clock);

    @BeforeEach void on() { alerts.listen(); }
    @AfterEach void off() { alerts.stop(); }

    private void breakIt() {
        LOG.error("Reminder failed for user {}", "asha@example.com", new RuntimeException("outer", new IllegalStateException("asha@example.com owes 500")));
    }

    private List<MailSender.Email> after(int expected) throws InterruptedException {
        for (int i = 0; i < 100 && sent.size() < expected; i++) Thread.sleep(10);
        Thread.sleep(50); // and no more than that
        assertThat(sent).hasSize(expected);
        return sent;
    }

    @Test
    void tellsWhatAndWhereWithoutAnybodysDetails() throws Exception {
        breakIt();
        var mail = after(1).getFirst();
        assertThat(mail.to()).isEqualTo("owner@example.com");
        assertThat(mail.subject()).startsWith("Jarlume problem: IllegalStateException in ErrorAlertsTest.breakIt, line ");
        assertThat(mail.text()).contains("29 December 2026 at 11:30", "Reminder failed for user {}").doesNotContain("asha", "500");
    }

    @Test
    void theSameProblemOnceAnHourWithACount() throws Exception {
        for (int i = 0; i < 4; i++) breakIt();
        after(1);
        now = now.plus(Duration.ofMinutes(61));
        breakIt();
        assertThat(after(2).get(1).text()).contains("It also happened 3 times");
    }

    @Test
    void atMostTenADay() throws Exception {
        for (int i = 0; i < 15; i++) LoggerFactory.getLogger("other.Place" + i).error("Broken");
        after(10);
        now = now.plus(Duration.ofHours(25));
        breakIt();
        after(11);
    }

    @Test
    void warningsAndHibernatesOwnNotesAreNotAlerts() throws Exception {
        LOG.warn("Only a warning");
        LoggerFactory.getLogger("org.hibernate.orm.jdbc.error").error("duplicate key");
        after(0);
    }
}
