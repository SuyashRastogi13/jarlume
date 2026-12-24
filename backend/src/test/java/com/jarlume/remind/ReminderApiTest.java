package com.jarlume.remind;

import com.jarlume.support.IntegrationTest;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.node.ArrayNode;
import tools.jackson.databind.node.ObjectNode;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.Map;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.assertj.core.api.Assertions.assertThat;

class ReminderApiTest extends IntegrationTest {

    @Autowired ReminderJob job;

    /** The sample with one subscription, renewing on this day, and no card. */
    private ObjectNode book(String next) throws Exception {
        ObjectNode book = (ObjectNode) sample().get("book");
        ArrayNode bills = (ArrayNode) book.get("bills");
        JsonNode music = bills.valueStream().filter(b -> b.get("name").asString().equals("Music and video")).findFirst().orElseThrow();
        bills.removeAll();
        bills.add(((ObjectNode) music.deepCopy()).put("next", next));
        for (JsonNode a : book.get("accounts")) ((ObjectNode) a).remove("due");
        return book;
    }

    /** Someone who gave permission for reminder emails. */
    private Person allowing(ObjectNode book) throws Exception {
        Person who = signUpWith(book);
        reply(as(who, body(put("/api/users/me/emails"), Map.of("summaryEmails", true, "reminderEmails", true))), 200);
        return who;
    }

    private void runAt(int day, int hour) {
        at(LocalDateTime.of(2027, 1, day, hour, 10));
        job.run();
    }

    private long reminders(Person who) {
        return outbox.sent.stream().filter(e -> e.to().equals(who.email()) && !e.subject().contains("Welcome")).count();
    }

    @Test
    void remindsOnceAWeekBefore() throws Exception {
        Person who = allowing(book("2027-01-10"));
        runAt(2, 12);
        assertThat(reminders(who)).isZero();
        runAt(3, 8); // too early in the morning
        assertThat(reminders(who)).isZero();
        runAt(3, 9);
        var mail = mailTo(who, "Music and video renews on 10 January for ₹149");
        assertThat(mail.text()).contains("Subscriptions page", "/unsubscribe?u=");
        runAt(3, 15);
        runAt(4, 9);
        assertThat(reminders(who)).isEqualTo(1);
    }

    @Test
    void notWhenKeptStoppedOrTurnedOff() throws Exception {
        ObjectNode kept = book("2027-01-10"), stopped = book("2027-01-10"), off = book("2027-01-10");
        ((ObjectNode) kept.get("bills").get(0)).put("kept", "2027-01-10");
        ((ObjectNode) stopped.get("bills").get(0)).put("stopped", "2027-01-01");
        off.put("remind", 0);
        Person a = allowing(kept), b = allowing(stopped), c = allowing(off);
        runAt(5, 10);
        assertThat(reminders(a) + reminders(b) + reminders(c)).isZero();
    }

    @Test
    void aFailedEmailIsSentLater() throws Exception {
        Person who = allowing(book("2027-01-10"));
        mailTo(who, "Welcome");
        outbox.broken = true;
        runAt(5, 10);
        outbox.broken = false;
        runAt(5, 11);
        assertThat(reminders(who)).isEqualTo(1);
    }

    @Test
    void cardBillsWithWhatIsOwed() throws Exception {
        ObjectNode book = (ObjectNode) sample().get("book");
        ((ArrayNode) book.get("bills")).removeAll();
        ((ArrayNode) book.get("transfers")).removeAll();
        Person who = allowing(book);
        runAt(1, 10);
        assertThat(mailTo(who, "Credit card").subject()).startsWith("Your Credit card bill of ₹").endsWith("is due on 5 January");
    }

    @Test
    void theCardDayInShortMonths() {
        assertThat(Reminders.cardDue(31, LocalDate.of(2027, 2, 10))).isEqualTo("2027-02-28");
        assertThat(Reminders.cardDue(5, LocalDate.of(2026, 12, 24))).isEqualTo("2027-01-05");
        assertThat(Reminders.cardDue(24, LocalDate.of(2026, 12, 24))).isEqualTo("2026-12-24");
    }

    @Test
    void ordinaryBillsAndOnlyWithPermission() throws Exception {
        ObjectNode book = book("2027-01-10");
        ((ObjectNode) book.get("bills").get(0)).put("name", "Electricity").put("amount", 900).put("plan", false);
        Person asked = allowing(book), never = signUpWith(book);
        runAt(5, 10);
        assertThat(mailTo(asked, "Electricity of ₹900 is due on 10 January").text()).doesNotContain("Subscriptions page");
        assertThat(reminders(never)).isZero();
    }

    @Test
    void weeklyBillsTheDayBefore() throws Exception {
        ObjectNode book = book("2027-01-10");
        ((ObjectNode) book.get("bills").get(0)).put("every", "week").put("plan", false);
        Person who = allowing(book);
        runAt(8, 10);
        assertThat(reminders(who)).isZero();
        runAt(9, 10);
        assertThat(reminders(who)).isEqualTo(1);
    }
}
